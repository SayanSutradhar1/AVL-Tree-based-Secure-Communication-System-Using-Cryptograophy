import crypto from "crypto";
import fs from "fs";

/**
 * Standard 256-bit symmetric key generation.
 */
export function generateKey(): Buffer {
  return crypto.randomBytes(32);
}

/**
 * LKH Parent Key Derivation (HMAC-SHA256 of left and right child keys).
 */
export function deriveKey(leftKey: Buffer, rightKey: Buffer): Buffer {
  return crypto.createHmac("sha256", leftKey).update(rightKey).digest();
}

/**
 * Encrypts a small buffer (like a file key) using AES-256-GCM.
 */
export function encryptFileKey(key: Buffer, masterKey: Buffer): {
  encryptedKey: string;
  iv: string;
  tag: string;
} {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", masterKey, iv);
  const encrypted = Buffer.concat([cipher.update(key), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    encryptedKey: encrypted.toString("hex"),
    iv: iv.toString("hex"),
    tag: tag.toString("hex"),
  };
}

/**
 * Decrypts a small buffer (like a file key) using AES-256-GCM.
 */
export function decryptFileKey(
  encryptedHex: string,
  masterKey: Buffer,
  ivHex: string,
  tagHex: string
): Buffer {
  const iv = Buffer.from(ivHex, "hex");
  const tag = Buffer.from(tagHex, "hex");
  const encrypted = Buffer.from(encryptedHex, "hex");

  const decipher = crypto.createDecipheriv("aes-256-gcm", masterKey, iv);
  decipher.setAuthTag(tag);

  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}

/**
 * Computes SHA-256 hash of a stream.
 */
export function calculateStreamHash(
  stream: NodeJS.ReadableStream
): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", (err) => reject(err));
  });
}
