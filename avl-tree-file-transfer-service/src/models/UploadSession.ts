import { Schema, model, Document, Types } from "mongoose";

export interface IUploadSession {
  uploadId: string;
  groupId: Types.ObjectId;
  ownerId: Types.ObjectId;
  filename: string;
  size: number;
  totalChunks: number;
  chunkSize: number;
  uploadedChunks: number[];
  status: "initialized" | "uploading" | "completed" | "failed";
  finalChecksum: string;
  encryptedFileKey: string;
  keyIv: string;
  keyTag: string;
  keyEpoch: number;
  serverPrivateKey?: string;
  serverPublicKey?: string;
  clientPublicKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IUploadSessionDocument extends IUploadSession, Document {}

const UploadSessionSchema = new Schema<IUploadSessionDocument>(
  {
    uploadId: { type: String, required: true, unique: true, index: true },
    groupId: { type: Schema.Types.ObjectId, ref: "Group", required: true },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    filename: { type: String, required: true },
    size: { type: Number, required: true },
    totalChunks: { type: Number, required: true },
    chunkSize: { type: Number, required: true },
    uploadedChunks: [{ type: Number }],
    status: {
      type: String,
      enum: ["initialized", "uploading", "completed", "failed"],
      default: "initialized",
    },
    finalChecksum: { type: String, required: true },
    encryptedFileKey: { type: String, required: true },
    keyIv: { type: String, required: true },
    keyTag: { type: String, required: true },
    keyEpoch: { type: Number, required: true },
    serverPrivateKey: { type: String },
    serverPublicKey: { type: String },
    clientPublicKey: { type: String },
  },
  { timestamps: true }
);

export const UploadSessionModel = model<IUploadSessionDocument>(
  "UploadSession",
  UploadSessionSchema
);
export default UploadSessionModel;
