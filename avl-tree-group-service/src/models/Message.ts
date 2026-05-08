import { Schema, model, Document, Types } from "mongoose";

// ─── Interface ────────────────────────────────────────────────────────────────

/** Shape of an encrypted group message stored in MongoDB. */
export interface IMessage {
  /** The group this message belongs to. */
  groupId: Types.ObjectId;
  /** The user who sent the message. */
  sender: Types.ObjectId;
  /**
   * AES-256-CBC ciphertext.  Plaintext is never stored.
   * Decryptable only with the group key from `keyEpoch`.
   */
  encryptedPayload: {
    iv: string;
    encryptedData: string;
  };
  /**
   * The `Group.keyEpoch` value at the time of encryption.
   * If the current epoch differs, the message cannot be decrypted
   * (group has been rekeyed since the message was sent).
   */
  keyEpoch: number;
  /** Users who have successfully decrypted this message. */
  readBy: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

export interface IMessageDocument extends IMessage, Document {
  _id: Types.ObjectId;
}

// ─── Schema ───────────────────────────────────────────────────────────────────

const MessageSchema = new Schema<IMessageDocument>(
  {
    groupId: {
      type: Schema.Types.ObjectId,
      ref: "Group",
      required: true,
      index: true,
    },
    sender: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    encryptedPayload: {
      iv:            { type: String, required: true },
      encryptedData: { type: String, required: true },
    },
    keyEpoch: { type: Number, required: true },
    readBy:   [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);

// Compound index for paginated message history queries
MessageSchema.index({ groupId: 1, createdAt: -1 });
MessageSchema.index({ groupId: 1, sender: 1 });

export const MessageModel = model<IMessageDocument>("Message", MessageSchema);
