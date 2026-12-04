/**
 * Minimal client for any OpenAI-compatible Chat Completions endpoint.
 *
 * Plain fetch, no SDK, so there is no extra dependency to install. Works with:
 *   - OpenAI            AI_BASE_URL=https://api.openai.com/v1           (default)
 *   - Google Gemini     AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
 *   - Groq / OpenRouter / a local Ollama server — anything that speaks the
 *     same /chat/completions + "tools" format.
 *
 * Server-only: it reads the API key from the environment.
 */

import dns from "node:dns";

// Some hosts advertise IPv6 but can't route it, so outgoing requests hang
// until they time out. Prefer IPv4 addresses for the AI provider.
try {
  dns.setDefaultResultOrder("ipv4first");
} catch {
  /* older Node: ignore */
}

export type ChatRole = "system" | "user" | "assistant" | "tool";

export type ToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};

export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | {
      role: "assistant";
      content: string | null;
      tool_calls?: ToolCall[];
      /** Gemini only: the model's raw parts (incl. thought signatures), sent back as-is. */
      geminiParts?: unknown[];
    }
  | { role: "tool"; tool_call_id: string; content: string };

export type ToolSchema = {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};

export class AgentConfigError extends Error {}

export function agentConfig() {
  const apiKey = process.env.AI_API_KEY || process.env.OPENAI_API_KEY || "";
  const baseUrl = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = (process.env.AI_MODEL || "gpt-4o-mini").trim();
  // Google's own host → use the native Gemini API. New AI Studio keys
  // ("AQ." Auth keys) are rejected by Google's OpenAI-compatible endpoint.
  const native = /(^|\.)generativelanguage\.googleapis\.com$/.test(safeHost(baseUrl));
  return { apiKey, baseUrl, model, enabled: Boolean(apiKey), provider: native ? "gemini" : "openai" };
}

function safeHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
}

export type LLMResult = { content: string | null; toolCalls: ToolCall[]; geminiParts?: unknown[] };

export async function chatCompletion(params: {
  messages: ChatMessage[];
  tools?: ToolSchema[];
  temperature?: number;
}): Promise<LLMResult> {
  const { apiKey, baseUrl, model, provider } = agentConfig();
  if (!apiKey) throw new AgentConfigError("AI_API_KEY is not set.");
  if (provider === "gemini") return geminiCompletion({ ...params, apiKey, model });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        // Strip our internal field before sending.
        messages: params.messages.map((m) =>
          m.role === "assistant" ? { role: m.role, content: m.content, tool_calls: m.tool_calls } : m
        ),
        tools: params.tools?.length ? params.tools : undefined,
        tool_choice: params.tools?.length ? "auto" : undefined,
        temperature: params.temperature ?? 0.3,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`LLM request failed (${res.status}): ${text.slice(0, 400)}`);
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string | null; tool_calls?: ToolCall[] } }[];
    };
    const message = data.choices?.[0]?.message;
    return {
      content: message?.content ?? null,
      toolCalls: Array.isArray(message?.tool_calls) ? message.tool_calls : [],
    };
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------- native Gemini -- */

type GeminiPart = {
  text?: string;
  thought?: boolean;
  functionCall?: { name: string; args?: Record<string, unknown>; id?: string };
  functionResponse?: { name: string; response: Record<string, unknown>; id?: string };
};

/**
 * Used when the configured model is missing (404), overloaded (503/429) or
 * too slow. gemini-3.5-flash-lite answered in under a second in testing.
 */
const GEMINI_FALLBACK_MODEL = "gemini-3.5-flash-lite";

async function geminiCompletion(params: {
  messages: ChatMessage[];
  tools?: ToolSchema[];
  temperature?: number;
  apiKey: string;
  model: string;
}): Promise<LLMResult> {
  try {
    return await geminiRequest(params);
  } catch (err) {
    // Older names (e.g. gemini-2.5-flash) return 404 for new AI Studio keys,
    // and bigger models can be overloaded or slow. Try the fallback once.
    const retryable =
      (err instanceof GeminiHttpError && [404, 429, 503].includes(err.status)) ||
      (err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError"));
    if (retryable && params.model !== GEMINI_FALLBACK_MODEL) {
      console.warn(`[agent] Gemini model "${params.model}" failed, retrying with ${GEMINI_FALLBACK_MODEL}`);
      return geminiRequest({ ...params, model: GEMINI_FALLBACK_MODEL });
    }
    throw err;
  }
}

class GeminiHttpError extends Error {
  constructor(
    public status: number,
    message: string,
    /** Google's error status, e.g. "UNAUTHENTICATED" or "NOT_FOUND". */
    public reason = ""
  ) {
    super(message);
  }
}

/**
 * A short, safe label for what went wrong, e.g. "gemini_401_UNAUTHENTICATED",
 * "network" or "timeout". Returned to the browser so failures can be read in
 * DevTools; it never contains the API key or the provider's full message.
 */
export function agentErrorCode(err: unknown): string {
  if (err instanceof AgentConfigError) return "not_configured";
  if (err instanceof GeminiHttpError) return `gemini_${err.status}${err.reason ? `_${err.reason}` : ""}`;
  if (err instanceof Error) {
    if (err.name === "AbortError") return "timeout";
    const m = /LLM request failed \((\d+)\)/.exec(err.message);
    if (m) return `openai_${m[1]}`;
    // fetch() itself failed: DNS, firewall or no outbound internet on the server.
    if (err.name === "TypeError" && /fetch failed/i.test(err.message)) {
      const cause = (err as Error & { cause?: { code?: string } }).cause?.code;
      return `network${cause ? `_${cause}` : ""}`;
    }
    return `internal_${err.name}`;
  }
  return "unknown";
}

async function geminiRequest(params: {
  messages: ChatMessage[];
  tools?: ToolSchema[];
  temperature?: number;
  apiKey: string;
  model: string;
}): Promise<LLMResult> {
  const system = params.messages
    .filter((m): m is { role: "system"; content: string } => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");

  // tool_call_id → function name, so tool results can be labelled.
  const callNames = new Map<string, string>();
  const contents: { role: "user" | "model"; parts: GeminiPart[] }[] = [];

  const push = (role: "user" | "model", parts: GeminiPart[]) => {
    const last = contents[contents.length - 1];
    if (last && last.role === role) last.parts.push(...parts);
    else contents.push({ role, parts });
  };

  for (const m of params.messages) {
    if (m.role === "system") continue;
    if (m.role === "user") push("user", [{ text: m.content }]);
    else if (m.role === "assistant") {
      for (const c of m.tool_calls ?? []) callNames.set(c.id, c.function.name);
      if (m.geminiParts?.length) push("model", m.geminiParts as GeminiPart[]);
      else {
        const parts: GeminiPart[] = [];
        if (m.content) parts.push({ text: m.content });
        for (const c of m.tool_calls ?? []) {
          parts.push({ functionCall: { name: c.function.name, args: safeJson(c.function.arguments) } });
        }
        if (parts.length) push("model", parts);
      }
    } else if (m.role === "tool") {
      const parsed = safeJson(m.content);
      push("user", [
        {
          functionResponse: {
            name: callNames.get(m.tool_call_id) ?? "tool",
            response: { result: parsed },
          },
        },
      ]);
    }
  }

  const functionDeclarations = (params.tools ?? []).map((t) => {
    const props = (t.function.parameters as { properties?: Record<string, unknown> }).properties;
    // Gemini rejects an OBJECT schema with no properties — omit it instead.
    return props && Object.keys(props).length
      ? { name: t.function.name, description: t.function.description, parameters: t.function.parameters }
      : { name: t.function.name, description: t.function.description };
  });

  const controller = new AbortController();
  // The fallback is the last attempt, so it gets more time.
  const timer = setTimeout(
    () => controller.abort(),
    params.model === GEMINI_FALLBACK_MODEL ? 25_000 : 15_000
  );
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": params.apiKey },
        body: JSON.stringify({
          ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
          contents,
          ...(functionDeclarations.length ? { tools: [{ functionDeclarations }] } : {}),
          // Gemini 3 models are tuned for their default temperature; lowering
          // it can make them loop, so only older models get our value.
          // Gemini 3: keep the default temperature, and ask for light thinking
          // so a shopping reply comes back in seconds, not tens of seconds.
          generationConfig: params.model.startsWith("gemini-3")
            ? { thinkingConfig: { thinkingLevel: "low" } }
            : { temperature: params.temperature ?? 0.3 },
        }),
        signal: controller.signal,
      }
    );
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      let reason = "";
      try {
        reason = String((JSON.parse(text) as { error?: { status?: string } }).error?.status ?? "");
      } catch {
        /* not JSON */
      }
      throw new GeminiHttpError(
        res.status,
        `Gemini request failed (${res.status}, model ${params.model}): ${text.slice(0, 400)}`,
        reason.replace(/[^A-Z_]/g, "")
      );
    }
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
      promptFeedback?: { blockReason?: string };
    };
    const parts = data.candidates?.[0]?.content?.parts ?? [];
    const text = parts
      .filter((p) => p.text && !p.thought)
      .map((p) => p.text)
      .join("")
      .trim();
    const toolCalls: ToolCall[] = parts
      .filter((p) => p.functionCall)
      .map((p, i) => ({
        id: p.functionCall!.id || `call_${Date.now()}_${i}`,
        type: "function",
        function: { name: p.functionCall!.name, arguments: JSON.stringify(p.functionCall!.args ?? {}) },
      }));
    if (!parts.length && data.promptFeedback?.blockReason) {
      return { content: "Sorry, I can't help with that message.", toolCalls: [] };
    }
    return { content: text || null, toolCalls, geminiParts: parts };
  } finally {
    clearTimeout(timer);
  }
}

function safeJson(value: string): Record<string, unknown> {
  try {
    const v = JSON.parse(value);
    return v && typeof v === "object" && !Array.isArray(v) ? v : { value: v };
  } catch {
    return {};
  }
}
