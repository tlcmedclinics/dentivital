import { NextResponse, type NextRequest } from "next/server";
import dns from "node:dns/promises";
import { forbidden, getSessionFromRequest, unauthorized } from "@/lib/auth";
import { agentConfig } from "@/lib/agent/llm";

/**
 * GET /api/agent/health  (admins only)
 *
 * Checks, from the server itself, whether it can reach the AI provider:
 * DNS lookup, a plain HTTPS request, and a tiny model call. Open it in the
 * browser while signed in as admin. The API key is never included.
 */

export const dynamic = "force-dynamic";

async function timed<T>(fn: () => Promise<T>) {
  const start = Date.now();
  try {
    const value = await fn();
    return { ok: true as const, ms: Date.now() - start, value };
  } catch (err) {
    const e = err as Error & { cause?: { code?: string; message?: string } };
    return {
      ok: false as const,
      ms: Date.now() - start,
      error: `${e.name}: ${e.message}${e.cause ? ` (cause: ${e.cause.code ?? ""} ${e.cause.message ?? ""})` : ""}`,
    };
  }
}

async function get(url: string, init?: RequestInit) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
  const text = await res.text();
  return { status: res.status, body: text.slice(0, 300) };
}

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) return unauthorized();
  if (session.role !== "admin") return forbidden();

  const { apiKey, model, provider, baseUrl } = agentConfig();
  const host = provider === "gemini" ? "generativelanguage.googleapis.com" : new URL(baseUrl).host;

  const [dnsAll, google, provHome] = await Promise.all([
    timed(() => dns.lookup(host, { all: true })),
    timed(() => get("https://www.google.com/generate_204")),
    timed(() => get(`https://${host}/`)),
  ]);

  const modelCall =
    provider === "gemini" && apiKey
      ? await timed(() =>
          get(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
              body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Reply with: ok" }] }] }),
            }
          )
        )
      : { ok: false, ms: 0, error: provider === "gemini" ? "AI_API_KEY not set" : "skipped (not Gemini)" };

  return NextResponse.json({
    node: process.version,
    provider,
    model,
    keySet: Boolean(apiKey),
    keyPrefix: apiKey ? `${apiKey.slice(0, 3)}…` : null,
    dns: dnsAll,
    internet: google,
    providerHost: provHome,
    modelCall,
  });
}
