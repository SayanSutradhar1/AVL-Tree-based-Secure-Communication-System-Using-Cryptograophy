import { Schema, model, Document, Types } from "mongoose";

// ─── Interface ────────────────────────────────────────────────────────────────

/** Shape of a User document in MongoDB. */
export interface IUser {
  username: string;
  email: string;
  /** Groups this user is currently a member of. */
  groups: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

export interface IUserDocument extends IUser, Document {
  _id: Types.ObjectId;
}

// ─── Schema ───────────────────────────────────────────────────────────────────

const UserSchema = new Schema<IUserDocument>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 2,
      maxlength: 50,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Invalid email format"],
    },
    groups: [{ type: Schema.Types.ObjectId, ref: "Group" }],
  },
  { timestamps: true }
);

export const UserModel = model<IUserDocument>("User", UserSchema);
