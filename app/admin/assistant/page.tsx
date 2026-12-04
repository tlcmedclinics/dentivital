import type { Metadata } from "next";
import AssistantManager, {
  type ConversationRow,
  type KnowledgeRow,
} from "@/components/admin/AssistantManager";
import { connectDB } from "@/lib/db";
import { agentConfig } from "@/lib/agent/llm";
import AgentConversation from "@/models/AgentConversation";
import KnowledgeDoc from "@/models/KnowledgeDoc";

export const metadata: Metadata = { title: "AI Assistant · Admin" };
export const dynamic = "force-dynamic";

async function load(): Promise<{ docs: KnowledgeRow[]; conversations: ConversationRow[] }> {
  if (!process.env.MONGODB_URI) return { docs: [], conversations: [] };
  try {
    await connectDB();
    const [docs, conversations] = await Promise.all([
      KnowledgeDoc.find().sort({ category: 1, title: 1 }).lean(),
      AgentConversation.find().sort({ updatedAt: -1 }).limit(30).lean(),
    ]);
    return JSON.parse(JSON.stringify({ docs, conversations }));
  } catch (err) {
    console.error("[admin/assistant]", err);
    return { docs: [], conversations: [] };
  }
}

export default async function AdminAssistantPage() {
  const { docs, conversations } = await load();
  const { enabled, model, baseUrl } = agentConfig();

  return (
    <>
      <header className="mb-8">
        <p className="eyebrow text-dv-coral-600">Customer support</p>
        <h1 className="mt-2 font-display text-3xl text-dv-teal-900">AI Assistant</h1>
        <p className="mt-1 text-sm text-dv-ink-soft">
          What Vita knows about your store, and what customers have been asking it.
        </p>
      </header>

      <div
        className={`mb-8 rounded-2xl border p-4 text-sm ${
          enabled
            ? "border-dv-success/30 bg-dv-success-bg text-dv-success"
            : "border-dv-warning/30 bg-dv-warning-bg text-dv-warning"
        }`}
      >
        {enabled ? (
          <>
            Assistant is <strong>live</strong> on the storefront · model <code>{model}</code> via{" "}
            <code>{new URL(baseUrl).host}</code>
          </>
        ) : (
          <>
            Assistant is <strong>off</strong>. Add <code>AI_API_KEY</code> (and optionally{" "}
            <code>AI_MODEL</code>, <code>AI_BASE_URL</code>) to <code>.env.local</code> and restart the
            server. See <code>AI_AGENT.md</code>.
          </>
        )}
      </div>

      <AssistantManager docs={docs} conversations={conversations} />
    </>
  );
}
