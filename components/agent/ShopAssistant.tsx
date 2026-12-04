"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { LifeBuoy, MessageCircle, Send, ShoppingBag, Sparkles, X } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useUI } from "@/context/UIContext";
import type { AgentProduct, AgentUI } from "@/lib/agent/tools";

type Turn = {
  role: "user" | "assistant";
  content: string;
  ui?: AgentUI;
  /** Just arrived: type it out instead of showing it all at once. */
  fresh?: boolean;
};

const STORAGE_KEY = "dentivital_assistant_v1";
const WELCOME: Turn = {
  role: "assistant",
  content:
    "Hi! I'm Vita, Dentivital's shopping assistant. I can help you pick a whitening product, answer shipping and returns questions, or check an order.",
};
const STARTERS = [
  "Which kit is best for sensitive teeth?",
  "How long does shipping take?",
  "Where is my order?",
];

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Floating chat widget. Talks to /api/agent/chat, renders product cards from
 * tool results, and lets the customer confirm "Add to cart" suggestions with
 * a click — the assistant itself never changes the cart.
 */
export default function ShopAssistant() {
  const { addItem, openDrawer } = useCart();
  const { toast } = useUI();
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([WELCOME]);
  const [conversationId, setConversationId] = useState("");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  // Is the assistant configured on the server? Hide the button if not.
  useEffect(() => {
    fetch("/api/agent/chat")
      .then((r) => r.json())
      .then((d: { enabled?: boolean }) => setEnabled(Boolean(d.enabled)))
      .catch(() => setEnabled(false));
  }, []);

  // Restore this tab's conversation.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { id: string; turns: Turn[] };
        if (saved.id && Array.isArray(saved.turns) && saved.turns.length) {
          setConversationId(saved.id);
          setTurns(saved.turns);
          return;
        }
      }
    } catch {
      /* ignore */
    }
    setConversationId(newId());
  }, []);

  useEffect(() => {
    if (!conversationId) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
          id: conversationId,
          turns: turns.slice(-40).map((t) => ({ role: t.role, content: t.content, ui: t.ui })),
        }));
    } catch {
      /* storage unavailable */
    }
  }, [conversationId, turns]);

  const scrollToEnd = useCallback(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [turns, busy, open]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    const next: Turn[] = [...turns, { role: "user", content }];
    setTurns(next);
    setInput("");
    setBusy(true);

    try {
      const res = await fetch("/api/agent/chat", {
        method: "POST",
        signal: AbortSignal.timeout(60_000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          // The welcome message is UI only; don't send it to the model.
          messages: next.slice(1).slice(-20).map(({ role, content }) => ({ role, content })),
        }),
      });
      const data = (await res.json()) as { reply?: string; ui?: AgentUI; error?: string };
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      setTurns((t) => [
        ...t,
        { role: "assistant", content: data.reply ?? "", ui: data.ui, fresh: true },
      ]);
    } catch (err) {
      setTurns((t) => [
        ...t,
        {
          role: "assistant",
          content:
            err instanceof Error && err.name === "TimeoutError"
              ? "That took too long to answer. Please try again in a moment."
              : err instanceof Error
                ? err.message
                : "Something went wrong. Please try again.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  function addToCart(p: AgentProduct, quantity = 1) {
    addItem(
      {
        productId: p.id,
        slug: p.slug,
        name: p.name,
        price: p.price,
        image: p.image,
        stock: p.stock,
      },
      quantity
    );
    toast.success("Added to cart", p.name);
    openDrawer();
  }

  function reset() {
    setTurns([WELCOME]);
    setConversationId(newId());
  }

  if (!enabled) return null;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open shopping assistant"
          className="fixed bottom-5 right-5 z-[90] flex items-center gap-2 rounded-full bg-dv-teal-900 px-5 py-3.5 text-sm font-medium text-white shadow-lift transition hover:-translate-y-0.5 hover:bg-dv-teal-700"
        >
          <MessageCircle className="h-5 w-5" />
          <span className="hidden sm:inline">Ask Vita</span>
        </button>
      )}

      {open && (
        <section
          aria-label="Shopping assistant"
          className="fixed inset-x-3 bottom-3 z-[90] flex h-[min(640px,calc(100dvh-1.5rem))] flex-col overflow-hidden rounded-2xl border border-dv-line bg-white shadow-lift sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[400px]"
        >
          <header className="flex items-center justify-between bg-dv-teal-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold leading-tight">Vita, your Dentivital assistant</p>
                <p className="text-[11px] text-white/70">AI assistant. It can make mistakes.</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={reset}
                className="rounded-md px-2 py-1 text-[11px] text-white/80 hover:bg-white/10"
              >
                New chat
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
                className="rounded-md p-1.5 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-dv-mint-50 px-4 py-4">
            {turns.map((t, i) => (
              <div key={i} className={t.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div className="max-w-[88%] space-y-2">
                  <div
                    className={
                      t.role === "user"
                        ? "whitespace-pre-wrap rounded-2xl rounded-br-sm bg-dv-teal-700 px-3.5 py-2 text-sm text-white"
                        : "whitespace-pre-wrap rounded-2xl rounded-bl-sm border border-dv-line bg-white px-3.5 py-2 text-sm text-dv-ink"
                    }
                  >
                    {t.fresh ? (
                      <TypedText
                        text={t.content}
                        onProgress={scrollToEnd}
                        onDone={() =>
                          setTurns((all) => all.map((x, j) => (j === i ? { ...x, fresh: false } : x)))
                        }
                      />
                    ) : (
                      t.content
                    )}
                  </div>

                  {!t.fresh && t.ui?.products?.length ? (
                    <div className="space-y-2">
                      {t.ui.products.map((p) => (
                        <ProductRow key={p.id} product={p} onAdd={() => addToCart(p)} />
                      ))}
                    </div>
                  ) : null}

                  {!t.fresh && t.ui?.cartSuggestions?.map(({ product, quantity }) => (
                    <button
                      key={`cart-${product.id}`}
                      type="button"
                      onClick={() => addToCart(product, quantity)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-dv-coral-500 px-3 py-2 text-sm font-medium text-white hover:bg-dv-coral-600"
                    >
                      <ShoppingBag className="h-4 w-4" />
                      Add {quantity > 1 ? `${quantity} × ` : ""}
                      {product.name} to cart
                    </button>
                  ))}

                  {!t.fresh && t.ui?.ticketCreated && (
                    <p className="flex items-center gap-1.5 text-xs text-dv-success">
                      <LifeBuoy className="h-3.5 w-3.5" /> Sent to our support team
                    </p>
                  )}
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex justify-start" role="status" aria-label="Vita is writing a reply">
                <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-dv-line bg-white px-4 py-3.5">
                  {[0, 1, 2].map((d) => (
                    <span
                      key={d}
                      className="h-2 w-2 rounded-full bg-dv-teal-500 motion-safe:animate-[dv-typing_1.2s_ease-in-out_infinite]"
                      style={{ animationDelay: `${d * 0.15}s` }}
                    />
                  ))}
                </div>
              </div>
            )}

            {turns.length === 1 && !busy && (
              <div className="flex flex-wrap gap-2 pt-1">
                {STARTERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void send(s)}
                    className="rounded-full border border-dv-line-strong bg-white px-3 py-1.5 text-xs text-dv-teal-900 hover:border-dv-teal-500"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={onSubmit} className="flex items-center gap-2 border-t border-dv-line bg-white p-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about products, shipping, orders…"
              maxLength={1000}
              className="flex-1 rounded-xl border border-dv-line bg-dv-mint-50 px-3 py-2.5 text-sm outline-none focus:border-dv-teal-500"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-dv-teal-900 text-white disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      )}
    </>
  );
}

function ProductRow({ product, onAdd }: { product: AgentProduct; onAdd: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-dv-line bg-white p-2">
      <Link
        href={product.url}
        className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-dv-mint-100"
      >
        {product.image ? (
          <Image src={product.image} alt={product.name} fill sizes="56px" className="object-contain p-1" />
        ) : null}
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={product.url} className="line-clamp-1 text-sm font-medium text-dv-teal-900 hover:underline">
          {product.name}
        </Link>
        <p className="text-xs text-dv-ink-soft">
          <span className="font-semibold text-dv-ink">{product.priceLabel}</span>
          {product.compareAtPriceLabel && (
            <span className="ml-1.5 line-through">{product.compareAtPriceLabel}</span>
          )}
          {!product.inStock && <span className="ml-1.5 text-dv-danger">Sold out</span>}
        </p>
      </div>
      <button
        type="button"
        onClick={onAdd}
        disabled={!product.inStock}
        aria-label={`Add ${product.name} to cart`}
        className="rounded-lg border border-dv-line-strong p-2 text-dv-teal-900 hover:bg-dv-mint-100 disabled:opacity-40"
      >
        <ShoppingBag className="h-4 w-4" />
      </button>
    </div>
  );
}

/**
 * Reveals a reply word by word, like it is being written. Long replies speed
 * up so nothing takes more than about two seconds. Reduced-motion users get
 * the whole text at once.
 */
function TypedText({
  text,
  onDone,
  onProgress,
}: {
  text: string;
  onDone: () => void;
  onProgress?: () => void;
}) {
  const words = text.split(/(\s+)/);
  const [count, setCount] = useState(0);
  const done = useRef(onDone);
  const progress = useRef(onProgress);
  useEffect(() => {
    done.current = onDone;
    progress.current = onProgress;
  });

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      done.current();
      return;
    }
    const step = Math.max(1, Math.ceil(words.length / 80));
    const id = window.setInterval(() => {
      setCount((c) => {
        const next = Math.min(words.length, c + step);
        if (next >= words.length) {
          window.clearInterval(id);
          window.setTimeout(() => done.current(), 120);
        }
        return next;
      });
      progress.current?.();
    }, 28);
    return () => window.clearInterval(id);
  }, [words.length]);

  return (
    <>
      {words.slice(0, count).join("")}
      {count < words.length && (
        <span
          aria-hidden
          className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[2px] bg-dv-teal-500 motion-safe:animate-pulse"
        />
      )}
    </>
  );
}
