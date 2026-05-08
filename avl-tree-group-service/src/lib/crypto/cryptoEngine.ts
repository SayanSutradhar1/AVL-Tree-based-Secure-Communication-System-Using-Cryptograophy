import crypto from "crypto";

export interface EncryptedPayload {
  iv: string;
  encryptedData: string;
}

export function generateKey(): Buffer {
  return crypto.randomBytes(32);
}

/**
 * Derives a parent (KEK) key from two child keys using HMAC-SHA256.
 * internal.key = HMAC-SHA256(leftKey, rightKey)
 */
export function deriveKey(leftKey: Buffer, rightKey: Buffer): Buffer {
  return crypto.createHmac("sha256", leftKey).update(rightKey).digest();
}

export function encryptMessage(
  message: string,
  key: Buffer
): EncryptedPayload {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);

  let encrypted = cipher.update(message, "utf8", "hex");
  encrypted += cipher.final("hex");

  return {
    iv: iv.toString("hex"),
    encryptedData: encrypted,
  };
}

export function decryptMessage(
  payload: EncryptedPayload,
  key: Buffer
): string {
  const decipher = crypto.createDecipheriv(
    "aes-256-cbc",
    key,
    Buffer.from(payload.iv, "hex")
  );

  let decrypted = decipher.update(payload.encryptedData, "hex", "utf8");
  decrypted += decipher.final("utf8");

  return decrypted;
}
