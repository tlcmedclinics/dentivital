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

export type ChatRole = "system" | "user" | "assistant" | "tool";

export type ToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};

export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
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
  const model = process.env.AI_MODEL || "gpt-4o-mini";
  return { apiKey, baseUrl, model, enabled: Boolean(apiKey) };
}

export async function chatCompletion(params: {
  messages: ChatMessage[];
  tools?: ToolSchema[];
  temperature?: number;
}): Promise<{ content: string | null; toolCalls: ToolCall[] }> {
  const { apiKey, baseUrl, model } = agentConfig();
  if (!apiKey) throw new AgentConfigError("AI_API_KEY is not set.");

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
        messages: params.messages,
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
