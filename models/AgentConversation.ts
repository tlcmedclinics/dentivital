import { Schema, models, model } from "mongoose";

/**
 * One row per chat-widget conversation, so the admin can read what customers
 * ask, which tools ran, and where the assistant failed.
 */
export interface IAgentTurn {
  role: "user" | "assistant";
  content: string;
  tools?: string[];
  at: Date;
}

export interface IAgentConversation {
  _id?: string;
  conversationId: string;
  userId?: string | null;
  email?: string | null;
  turns: IAgentTurn[];
  toolCalls: number;
  failures: number;
  handedOff: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

const TurnSchema = new Schema<IAgentTurn>(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, default: "" },
    tools: { type: [String], default: [] },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const AgentConversationSchema = new Schema<IAgentConversation>(
  {
    conversationId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, default: null, index: true },
    email: { type: String, default: null },
    turns: { type: [TurnSchema], default: [] },
    toolCalls: { type: Number, default: 0 },
    failures: { type: Number, default: 0 },
    handedOff: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default models.AgentConversation ||
  model<IAgentConversation>("AgentConversation", AgentConversationSchema);
