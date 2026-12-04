import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionFromRequest } from "@/lib/auth";
import { AgentConfigError, agentConfig, agentErrorCode } from "@/lib/agent/llm";
import { logTurn, runAgent } from "@/lib/agent/run";

/**
 * POST /api/agent/chat
 * Body: { conversationId, messages: [{ role, content }] } — the last message
 * must be the customer's. Returns { reply, ui }.
 */

const bodySchema = z.object({
  conversationId: z.string().trim().min(8).max(64),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(4000),
      })
    )
    .min(1)
    .max(40),
});

/* Simple per-IP limiter. In-memory, so it resets on restart and is per
 * server instance — good enough to stop accidental loops and casual abuse.
 * Use Upstash/Redis if you run several instances. */
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 15;
const hits = new Map<string, number[]>();

function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > MAX_PER_WINDOW;
}

export async function GET() {
  return NextResponse.json({ enabled: agentConfig().enabled });
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) {
    return NextResponse.json(
      { error: "You're sending messages very fast. Please wait a minute." },
      { status: 429 }
    );
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid chat request." }, { status: 400 });
  }

  const { conversationId, messages } = parsed.data;
  const last = messages[messages.length - 1];
  if (last.role !== "user") {
    return NextResponse.json({ error: "The last message must be from the customer." }, { status: 400 });
  }

  // Only the most recent turns go to the model: keeps cost and latency down.
  const history = messages.slice(-12);
  if (history[0]?.role === "assistant") history.shift();
  const session = getSessionFromRequest(req);

  try {
    const result = await runAgent({ history, session });
    await logTurn({
      conversationId,
      session,
      userMessage: last.content,
      reply: result.reply,
      toolsUsed: result.toolsUsed,
      handedOff: result.ui.ticketCreated,
    });
    return NextResponse.json({ reply: result.reply, ui: result.ui });
  } catch (err) {
    if (err instanceof AgentConfigError) {
      return NextResponse.json(
        { error: "The shopping assistant isn't set up yet." },
        { status: 503 }
      );
    }
    console.error("[agent:chat]", err);
    const detail = err instanceof Error ? err.message : String(err);
    const reply =
      "Sorry, I'm having a technical problem right now. You can try again in a moment or use our contact page." +
      (session?.role === "admin" ? `\n\n[Admin only] ${detail.slice(0, 500)}` : "");
    await logTurn({
      conversationId,
      session,
      userMessage: last.content,
      reply,
      toolsUsed: [],
      failed: true,
      errorDetail: `${agentErrorCode(err)}: ${detail.slice(0, 600)}`,
    });
    return NextResponse.json({
      reply,
      ui: { products: [], cartSuggestions: [], ticketCreated: false },
      errorCode: agentErrorCode(err),
    });
  }
}
