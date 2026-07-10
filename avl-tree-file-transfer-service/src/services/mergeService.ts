import fs from "fs";
import path from "path";
import crypto from "crypto";
import { Types } from "mongoose";
import UploadSessionModel from "../models/UploadSession";
import FileMetadataModel, { IFileMetadataDocument } from "../models/FileMetadata";
import GroupModel from "../models/Group";
import AVLTree from "../lib/avl/AVLTree";
import { decryptFileKey } from "../lib/crypto/cryptoEngine";

// Helper to ensure directory exists
const ensureDir = (dirPath: string) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

export class MergeService {
  private uploadDir: string;

  constructor() {
    this.uploadDir = process.env.UPLOAD_DIR || "./uploads";
  }

  /**
   * Merges all uploaded chunks of a session, decrypting them on the fly,
   * verifying the final file SHA-256 checksum, and deleting temporary files.
   */
  async mergeFile(uploadId: string): Promise<IFileMetadataDocument> {
    const session = await UploadSessionModel.findOne({ uploadId });
    if (!session) {
      throw new Error(`Upload session "${uploadId}" not found`);
    }

    if (session.uploadedChunks.length !== session.totalChunks) {
      throw new Error(
        `Cannot merge: only ${session.uploadedChunks.length}/${session.totalChunks} chunks uploaded`
      );
    }

    const tempChunkDir = path.join(this.uploadDir, "temp", uploadId);

    // Verify all chunk files exist on disk
    for (let i = 0; i < session.totalChunks; i++) {
      const chunkPath = path.join(tempChunkDir, `${i}.enc`);
      if (!fs.existsSync(chunkPath)) {
        throw new Error(`Missing chunk file on disk: ${i}.enc`);
      }
    }

    // Load group key to decrypt fileKey
    const group = await GroupModel.findById(session.groupId);
    if (!group) {
      throw new Error(`Group "${session.groupId}" not found`);
    }

    const tree = AVLTree.fromDBState(group.treeState);
    const groupKey = tree.groupKey;

    let fileKey: Buffer;
    try {
      fileKey = decryptFileKey(
        session.encryptedFileKey,
        groupKey,
        session.keyIv,
        session.keyTag
      );
    } catch (err: any) {
      throw new Error(`Failed to decrypt file key: ${err.message}`);
    }

    // Ensure output directories exist
    const completedDir = path.join(this.uploadDir, "completed");
    ensureDir(completedDir);

    const mergedFilePath = path.join(completedDir, `${uploadId}-${session.filename}`);
    const writeStream = fs.createWriteStream(mergedFilePath);

    const hashGenerator = crypto.createHash("sha256");

    // Perform sequential streaming decryption and merging
    try {
      for (let i = 0; i < session.totalChunks; i++) {
        const chunkPath = path.join(tempChunkDir, `${i}.enc`);
        await this.decryptAndAppendChunk(chunkPath, fileKey, writeStream, hashGenerator);
      }
      writeStream.end();
    } catch (err: any) {
      writeStream.destroy();
      // Clean up the partial merged file
      if (fs.existsSync(mergedFilePath)) {
        fs.unlinkSync(mergedFilePath);
      }
      throw new Error(`Error during chunk decryption/merge: ${err.message}`);
    }

    // Wait for the write stream to finish flushing to disk
    await new Promise<void>((resolve, reject) => {
      writeStream.on("finish", () => resolve());
      writeStream.on("error", (err) => reject(err));
    });

    // Check computed hash of merged plaintext file
    const finalComputedHash = hashGenerator.digest("hex");
    if (finalComputedHash !== session.finalChecksum) {
      // Delete corrupt merged file
      if (fs.existsSync(mergedFilePath)) {
        fs.unlinkSync(mergedFilePath);
      }
      session.status = "failed";
      await session.save();
      throw new Error(
        `File integrity check failed: Final checksum mismatch. Computed: ${finalComputedHash}, Expected: ${session.finalChecksum}`
      );
    }

    // Merge succeeded! Create file metadata record with current group members list
    const fileMetadata = await FileMetadataModel.create({
      fileId: uploadId,
      groupId: session.groupId,
      ownerId: session.ownerId,
      filename: session.filename,
      size: session.size,
      finalChecksum: session.finalChecksum,
      filePath: mergedFilePath,
      authorizedMembers: group.members, // Snapshot of active group members at completion
    });

    // Cleanup temporary chunks
    if (fs.existsSync(tempChunkDir)) {
      const files = fs.readdirSync(tempChunkDir);
      for (const file of files) {
        fs.unlinkSync(path.join(tempChunkDir, file));
      }
      fs.rmdirSync(tempChunkDir);
    }

    // Delete session document
    await UploadSessionModel.deleteOne({ uploadId });

    // Trigger immediate group key tree re-keying on group service for extra security
    triggerGroupRekey(session.groupId.toString()).catch((err) =>
      console.error(`[MergeService] Failed to trigger group rekey:`, err)
    );

    return fileMetadata;
  }

  /**
   * Helper that decrypts a GCM encrypted chunk file and appends it to the final write stream
   * while feeding the decrypted bytes to the SHA-256 hash generator.
   */
  private async decryptAndAppendChunk(
    encryptedFilePath: string,
    fileKey: Buffer,
    writeStream: fs.WriteStream,
    hashGenerator: crypto.Hash
  ): Promise<void> {
    const fileHandle = await fs.promises.open(encryptedFilePath, "r");
    const { size } = await fileHandle.stat();

    if (size < 28) {
      await fileHandle.close();
      throw new Error(`Corrupted chunk file ${path.basename(encryptedFilePath)}: size is too small`);
    }

    // Read the IV (12 bytes) and Auth Tag (16 bytes) appended at the end of the file
    const iv = Buffer.alloc(12);
    const tag = Buffer.alloc(16);

    await fileHandle.read(iv, 0, 12, size - 28);
    await fileHandle.read(tag, 0, 16, size - 16);
    await fileHandle.close();

    // Ciphertext resides from byte 0 to size - 29 (inclusive)
    const ciphertextEnd = size - 29;

    return new Promise<void>((resolve, reject) => {
      const readStream = fs.createReadStream(encryptedFilePath, {
        start: 0,
        end: ciphertextEnd,
      });

      const decipher = crypto.createDecipheriv("aes-256-gcm", fileKey, iv);
      decipher.setAuthTag(tag);

      readStream.on("data", (chunk: any) => {
        try {
          const decrypted = decipher.update(chunk);
          if (decrypted.length > 0) {
            hashGenerator.update(decrypted);
            writeStream.write(decrypted);
          }
        } catch (err) {
          readStream.destroy();
          reject(err);
        }
      });

      readStream.on("end", () => {
        try {
          const final = decipher.final();
          if (final.length > 0) {
            hashGenerator.update(final);
            writeStream.write(final);
          }
          resolve();
        } catch (err) {
          reject(err);
        }
      });

      readStream.on("error", (err) => {
        reject(err);
      });
    });
  }
}

/**
 * Triggers an immediate group key tree rotation on the group communication service.
 */
async function triggerGroupRekey(groupId: string): Promise<void> {
  const groupServiceUrl = process.env.GROUP_SERVICE_URL || "http://localhost:5000";
  const url = `${groupServiceUrl}/api/groups/${groupId}/rekey`;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    if (!response.ok) {
      const text = await response.text();
      console.warn(`[triggerGroupRekey] Group rekey failed with status ${response.status}: ${text}`);
    } else {
      console.log(`[triggerGroupRekey] Immediate group rekey triggered for group ${groupId}`);
    }
  } catch (err: any) {
    console.error(`[triggerGroupRekey] Network error: ${err.message}`);
  }
}

export const mergeService = new MergeService();
export default mergeService;
