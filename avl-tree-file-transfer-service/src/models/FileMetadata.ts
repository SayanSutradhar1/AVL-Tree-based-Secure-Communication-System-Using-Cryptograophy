import { Schema, model, Document, Types } from "mongoose";

export interface IFileMetadata {
  fileId: string;
  groupId: Types.ObjectId;
  ownerId: Types.ObjectId;
  filename: string;
  size: number;
  finalChecksum: string;
  filePath: string;
  authorizedMembers: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

export interface IFileMetadataDocument extends IFileMetadata, Document {}

const FileMetadataSchema = new Schema<IFileMetadataDocument>(
  {
    fileId: { type: String, required: true, unique: true, index: true },
    groupId: { type: Schema.Types.ObjectId, ref: "Group", required: true },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    filename: { type: String, required: true },
    size: { type: Number, required: true },
    finalChecksum: { type: String, required: true },
    filePath: { type: String, required: true },
    authorizedMembers: [{ type: Schema.Types.ObjectId, ref: "User", required: true }],
  },
  { timestamps: true }
);

export const FileMetadataModel = model<IFileMetadataDocument>(
  "FileMetadata",
  FileMetadataSchema
);
export default FileMetadataModel;
