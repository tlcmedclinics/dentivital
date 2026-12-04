import { connectDB } from "@/lib/db";
import { chatCompletion, type ChatMessage } from "@/lib/agent/llm";
import { systemPrompt } from "@/lib/agent/prompt";
import { runTool, toolSchemasFor, type AgentUI } from "@/lib/agent/tools";
import AgentConversationModel from "@/models/AgentConversation";
import type { SessionUser } from "@/types";

/** Upper bound on model ↔ tool round-trips per customer message. */
const MAX_STEPS = 5;

export type ClientTurn = { role: "user" | "assistant"; content: string };

export type AgentReply = {
  reply: string;
  ui: AgentUI;
  toolsUsed: string[];
};

/**
 * One customer message in, one reply out.
 *
 * The loop: send the conversation + tool list to the model → if it asks for
 * tools, run them on the server and send the results back → repeat until it
 * answers in plain text (or MAX_STEPS is hit).
 */
export async function runAgent(params: {
  history: ClientTurn[];
  session: SessionUser | null;
}): Promise<AgentReply> {
  const ui: AgentUI = { products: [], cartSuggestions: [], ticketCreated: false };
  const toolsUsed: string[] = [];

  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt(params.session) },
    ...params.history.map((t) => ({ role: t.role, content: t.content }) as ChatMessage),
  ];

  const deadline = Date.now() + 50_000;

  for (let step = 0; step < MAX_STEPS; step++) {
    if (Date.now() > deadline) {
      const err = new Error("Agent took too long");
      err.name = "AbortError";
      throw err;
    }
    const { content, toolCalls, geminiParts } = await chatCompletion({
      messages,
      tools: toolSchemasFor(params.session),
    });

    if (!toolCalls.length) {
      return {
        reply: content?.trim() || "Sorry, I couldn't put an answer together. Could you rephrase that?",
        ui,
        toolsUsed,
      };
    }

    messages.push({ role: "assistant", content: content ?? null, tool_calls: toolCalls, geminiParts });

    for (const call of toolCalls) {
      toolsUsed.push(call.function.name);
      const result = await runTool(call.function.name, call.function.arguments, {
        session: params.session,
        ui,
      });
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }

  return {
    reply:
      "I'm having trouble finishing that one. Would you like me to pass it to our support team?",
    ui,
    toolsUsed,
  };
}

/** Best-effort conversation log for the admin page. Never throws. */
export async function logTurn(params: {
  conversationId: string;
  session: SessionUser | null;
  userMessage: string;
  reply: string;
  toolsUsed: string[];
  failed?: boolean;
  handedOff?: boolean;
  /** Technical error text. Stored for the admin page only, never sent to customers. */
  errorDetail?: string;
}) {
  if (!process.env.MONGODB_URI) return;
  try {
    await connectDB();
    const now = new Date();
    await AgentConversationModel.updateOne(
      { conversationId: params.conversationId },
      {
        $setOnInsert: {
          conversationId: params.conversationId,
          userId: params.session?.id ?? null,
          email: params.session?.email ?? null,
        },
        $push: {
          turns: {
            $each: [
              { role: "user", content: params.userMessage.slice(0, 2000), tools: [], at: now },
              {
                role: "assistant",
                content: (params.errorDetail
                  ? `${params.reply}\n\n[Error, visible to admins only] ${params.errorDetail}`
                  : params.reply
                ).slice(0, 4000),
                tools: params.toolsUsed,
                at: now,
              },
            ],
            $slice: -100,
          },
        },
        $inc: { toolCalls: params.toolsUsed.length, failures: params.failed ? 1 : 0 },
        ...(params.handedOff ? { $set: { handedOff: true } } : {}),
      },
      { upsert: true }
    );
  } catch (err) {
    console.error("[agent:log]", err);
  }
}
