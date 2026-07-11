import fs from "fs";
import path from "path";
import crypto from "crypto";
import { Types } from "mongoose";
import UploadSessionModel, { IUploadSessionDocument } from "../models/UploadSession";
import GroupModel from "../models/Group";
import AVLTree from "../lib/avl/AVLTree";
import { generateKey, encryptFileKey, decryptFileKey } from "../lib/crypto/cryptoEngine";

// Helper to ensure directory exists
const ensureDir = (dirPath: string) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

export class UploadService {
  private uploadDir: string;

  constructor() {
    this.uploadDir = process.env.UPLOAD_DIR || "./uploads";
    ensureDir(this.uploadDir);
  }

  /**
   * Initializes a secure chunk-based upload session.
   * Generates a random file encryption key, encrypts it using the group's current root key,
   * and saves the session metadata.
   */
  async initializeSession(params: {
    groupId: string;
    ownerId: string;
    filename: string;
    size: number;
    totalChunks: number;
    chunkSize: number;
    finalChecksum: string;
    clientPublicKey?: string;
  }): Promise<IUploadSessionDocument> {
    const { groupId, ownerId, filename, size, totalChunks, chunkSize, finalChecksum, clientPublicKey } = params;

    const group = await GroupModel.findById(groupId);
    if (!group || !group.isActive) {
      throw new Error(`Group "${groupId}" is not active or not found`);
    }

    // Reconstruct the AVL Tree to get the active group key (root key)
    const tree = AVLTree.fromDBState(group.treeState);
    const groupKey = tree.groupKey;
    if (!groupKey || groupKey.equals(Buffer.alloc(32))) {
      throw new Error(`Group "${groupId}" has no members, cannot derive encryption key`);
    }

    // Generate a fresh random key for this specific file
    const fileKey = generateKey();

    // Envelope encryption: Encrypt fileKey using the group key (root key)
    const envelope = encryptFileKey(fileKey, groupKey);

    // Generate server's RSA keypair for session-specific hybrid decryption
    const { publicKey: serverPublicKey, privateKey: serverPrivateKey } = crypto.generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs1", format: "pem" },
    });

    const uploadId = crypto.randomUUID();

    // Create session
    const session = await UploadSessionModel.create({
      uploadId,
      groupId: new Types.ObjectId(groupId),
      ownerId: new Types.ObjectId(ownerId),
      filename,
      size,
      totalChunks,
      chunkSize,
      uploadedChunks: [],
      status: "initialized",
      finalChecksum,
      encryptedFileKey: envelope.encryptedKey,
      keyIv: envelope.iv,
      keyTag: envelope.tag,
      keyEpoch: group.keyEpoch,
      serverPrivateKey,
      serverPublicKey,
      clientPublicKey,
    });

    // Create a temporary directory for this upload
    const tempChunkDir = path.join(this.uploadDir, "temp", uploadId);
    ensureDir(tempChunkDir);

    return session;
  }

  /**
   * Process and save an uploaded chunk.
   * Compares the computed raw chunk hash against the client-provided checksum,
   * encrypts it using AES-256-GCM, and appends the IV and GCM auth tag at the end.
   */
  async uploadChunk(
    uploadId: string,
    chunkIndex: number,
    chunkChecksum: string,
    inputStream: NodeJS.ReadableStream,
    encryptedChunkKey?: string,
    chunkIv?: string,
    chunkTag?: string,
    chunkHmac?: string,
    chunkSignature?: string
  ): Promise<{ status: string; uploadedChunks: number[] }> {
    const session = await UploadSessionModel.findOne({ uploadId });
    if (!session) {
      throw new Error(`Upload session "${uploadId}" not found`);
    }

    if (session.status === "completed" || session.status === "failed") {
      throw new Error(`Upload session "${uploadId}" is already ${session.status}`);
    }

    if (chunkIndex < 0 || chunkIndex >= session.totalChunks) {
      throw new Error(`Invalid chunk index ${chunkIndex}. Total chunks: ${session.totalChunks}`);
    }

    // Load group key of the session's epoch to decrypt the fileKey
    const group = await GroupModel.findById(session.groupId);
    if (!group) {
      throw new Error(`Group "${session.groupId}" not found`);
    }

    // Reconstruct the AVL tree
    const tree = AVLTree.fromDBState(group.treeState);
    const groupKey = tree.groupKey;

    // Decrypt the fileKey
    let fileKey: Buffer;
    try {
      fileKey = decryptFileKey(
        session.encryptedFileKey,
        groupKey,
        session.keyIv,
        session.keyTag
      );
    } catch (err: any) {
      throw new Error(`Failed to decrypt file key. Verification or group state changed: ${err.message}`);
    }

    // Read the entire stream of uploaded bytes into memory (chunk is max 1MB)
    const chunks: Buffer[] = [];
    for await (const chunk of inputStream) {
      chunks.push(chunk as Buffer);
    }
    const uploadedBytes = Buffer.concat(chunks);

    let rawChunk: Buffer;

    // If secure asymmetric/hybrid transmission parameters are present, process them
    if (encryptedChunkKey && chunkIv && chunkTag && chunkHmac && chunkSignature) {
      if (!session.serverPrivateKey) {
        throw new Error("Server private key not found in upload session");
      }
      if (!session.clientPublicKey) {
        throw new Error("Client public key not found in upload session");
      }

      // 1. Decrypt chunkKey using the server's private key (Asymmetric Cryptosystem)
      let chunkKey: Buffer;
      try {
        chunkKey = crypto.privateDecrypt(
          {
            key: session.serverPrivateKey,
            padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
            oaepHash: "sha256",
          },
          Buffer.from(encryptedChunkKey, "hex")
        );
      } catch (err: any) {
        throw new Error(`Asymmetric decryption of chunk key failed: ${err.message}`);
      }

      // 2. Verify signature on chunk HMAC (Signed Hash concept)
      try {
        const verifier = crypto.createVerify("SHA256");
        verifier.update(chunkHmac);
        const isSigValid = verifier.verify(
          session.clientPublicKey,
          Buffer.from(chunkSignature, "hex")
        );
        if (!isSigValid) {
          throw new Error("Invalid signature on chunk HMAC");
        }
      } catch (err: any) {
        throw new Error(`Signature verification failed: ${err.message}`);
      }

      // 3. Verify HMAC (Integrity checking of transmission ciphertext)
      const hmac = crypto.createHmac("sha256", chunkKey);
      hmac.update(uploadedBytes);
      const computedHmac = hmac.digest("hex");
      if (computedHmac !== chunkHmac) {
        throw new Error(`Transmission integrity check failed: HMAC mismatch.`);
      }

      // 4. Decrypt the transmitted ciphertext using the chunk key (Symmetric AES-256-GCM)
      try {
        const decipher = crypto.createDecipheriv(
          "aes-256-gcm",
          chunkKey,
          Buffer.from(chunkIv, "hex")
        );
        decipher.setAuthTag(Buffer.from(chunkTag, "hex"));
        rawChunk = Buffer.concat([
          decipher.update(uploadedBytes),
          decipher.final(),
        ]);
      } catch (err: any) {
        throw new Error(`Decryption of transmitted chunk failed: ${err.message}`);
      }
    } else {
      // Fallback: treat as raw/plaintext upload in transit
      rawChunk = uploadedBytes;
    }

    // Verify plaintext integrity against chunkChecksum
    const computedPlaintextHash = crypto.createHash("sha256").update(rawChunk).digest("hex");
    if (computedPlaintextHash !== chunkChecksum) {
      throw new Error(`Integrity verification failed for chunk ${chunkIndex}. Plaintext hash mismatch.`);
    }

    // Encrypt the chunk for long-term server storage using the group's fileKey
    const storageIv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", fileKey, storageIv);
    const storageEncrypted = Buffer.concat([
      cipher.update(rawChunk),
      cipher.final(),
    ]);
    const storageTag = cipher.getAuthTag();

    const tempChunkDir = path.join(this.uploadDir, "temp", uploadId);
    ensureDir(tempChunkDir);
    const chunkPath = path.join(tempChunkDir, `${chunkIndex}.enc`);

    // Append storageIv and storageTag at the end of the encrypted file to preserve merge compatibility
    const fileData = Buffer.concat([storageEncrypted, storageIv, storageTag]);
    fs.writeFileSync(chunkPath, fileData);

    // Update session state
    const updatedSession = await UploadSessionModel.findOneAndUpdate(
      { uploadId },
      {
        $addToSet: { uploadedChunks: chunkIndex },
        status: "uploading",
      },
      { new: true }
    );

    if (!updatedSession) {
      throw new Error(`Failed to update upload session state`);
    }

    return {
      status: updatedSession.status,
      uploadedChunks: updatedSession.uploadedChunks,
    };
  }

  /**
   * Returns session metadata, indicating which chunks are uploaded and which are missing.
   */
  async getSessionStatus(uploadId: string): Promise<{
    uploadId: string;
    filename: string;
    size: number;
    totalChunks: number;
    uploadedChunks: number[];
    missingChunks: number[];
    status: string;
  }> {
    const session = await UploadSessionModel.findOne({ uploadId });
    if (!session) {
      throw new Error(`Upload session "${uploadId}" not found`);
    }

    const allChunkIndices = Array.from({ length: session.totalChunks }, (_, i) => i);
    const missingChunks = allChunkIndices.filter(
      (idx) => !session.uploadedChunks.includes(idx)
    );

    return {
      uploadId: session.uploadId,
      filename: session.filename,
      size: session.size,
      totalChunks: session.totalChunks,
      uploadedChunks: session.uploadedChunks,
      missingChunks,
      status: session.status,
    };
  }

  /**
   * Deletes temporary chunk files and removes the upload session.
   */
  async deleteSession(uploadId: string): Promise<void> {
    const session = await UploadSessionModel.findOne({ uploadId });
    if (!session) {
      throw new Error(`Upload session "${uploadId}" not found`);
    }

    const tempChunkDir = path.join(this.uploadDir, "temp", uploadId);
    if (fs.existsSync(tempChunkDir)) {
      const files = fs.readdirSync(tempChunkDir);
      for (const file of files) {
        fs.unlinkSync(path.join(tempChunkDir, file));
      }
      fs.rmdirSync(tempChunkDir);
    }

    await UploadSessionModel.deleteOne({ uploadId });
  }

  /**
   * Rekey all files and upload sessions in a group.
   * Decrypts the fileKey using the oldGroupKey and re-encrypts it using the newGroupKey.
   */
  async rekeyGroupFiles(
    groupId: string,
    oldGroupKey: Buffer,
    newGroupKey: Buffer,
    newEpoch: number
  ): Promise<void> {
    // 1. Rekey active upload sessions
    const sessions = await UploadSessionModel.find({
      groupId: new Types.ObjectId(groupId),
      status: { $in: ["initialized", "uploading"] },
    });

    for (const session of sessions) {
      try {
        const fileKey = decryptFileKey(
          session.encryptedFileKey,
          oldGroupKey,
          session.keyIv,
          session.keyTag
        );
        const newEnvelope = encryptFileKey(fileKey, newGroupKey);

        session.encryptedFileKey = newEnvelope.encryptedKey;
        session.keyIv = newEnvelope.iv;
        session.keyTag = newEnvelope.tag;
        session.keyEpoch = newEpoch;
        await session.save();
      } catch (err: any) {
        console.error(`[UploadService] Failed to rekey session ${session.uploadId}: ${err.message}`);
      }
    }
  }
}

export const uploadService = new UploadService();
export default uploadService;
