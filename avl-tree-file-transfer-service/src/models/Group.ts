import { Schema, model, Document, Types } from "mongoose";
import { AVLNodeDBState } from "../lib/avl/AVLTree";

export interface IGroup {
  name: string;
  members: Types.ObjectId[];
  keyEpoch: number;
  isActive: boolean;
  treeState: AVLNodeDBState | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IGroupDocument extends IGroup, Document {
  _id: Types.ObjectId;
}

const GroupSchema = new Schema<IGroupDocument>(
  {
    name: { type: String, required: true },
    members: [{ type: Schema.Types.ObjectId, ref: "User" }],
    keyEpoch: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    treeState: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

export const GroupModel = model<IGroupDocument>("Group", GroupSchema);
export default GroupModel;
