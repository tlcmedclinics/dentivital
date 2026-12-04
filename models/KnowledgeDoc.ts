import { Schema, models, model } from "mongoose";

/**
 * Store knowledge the AI assistant is allowed to answer from: shipping,
 * returns, refunds, how-to-use guides, brand info. Edited by admins at
 * /admin/assistant. Product facts (price, stock) are NOT kept here — the
 * assistant reads those live from the Product collection.
 */
export interface IKnowledgeDoc {
  _id?: string;
  title: string;
  category: string;
  content: string;
  active: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

const KnowledgeDocSchema = new Schema<IKnowledgeDoc>(
  {
    title: { type: String, required: true, trim: true },
    category: { type: String, default: "general", trim: true, lowercase: true, index: true },
    content: { type: String, required: true },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export default models.KnowledgeDoc || model<IKnowledgeDoc>("KnowledgeDoc", KnowledgeDocSchema);
