"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, LifeBuoy, Package, RotateCcw, ShoppingBag, Sparkles, Truck, X } from "lucide-react";
import ChatMarkdown from "@/components/agent/ChatMarkdown";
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
    "Hi, I'm **Vita**. I can help you choose a whitening kit, answer questions about shipping and returns, or check on an order.",
};
const STARTERS = [
  { icon: Sparkles, label: "Best kit for sensitive teeth?" },
  { icon: Truck, label: "How long does shipping take?" },
  { icon: Package, label: "Where is my order?" },
];

const EASE = [0.22, 1, 0.36, 1] as const;

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Floating chat widget. Talks to /api/agent/chat, renders product cards from
 * tool results, and lets the customer confirm "Add to cart" suggestions with
 * a click. The assistant itself never changes the cart.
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
  const inputRef = useRef<HTMLTextAreaElement>(null);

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
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          id: conversationId,
          turns: turns.slice(-40).map((t) => ({ role: t.role, content: t.content, ui: t.ui })),
        })
      );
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

  useEffect(() => {
    if (open) window.setTimeout(() => inputRef.current?.focus(), 250);
  }, [open]);

  // Close with Escape.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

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
      {/* Launcher */}
      <AnimatePresence>
        {!open && (
          <motion.button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open Vita, the shopping assistant"
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.9 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="group fixed bottom-4 right-4 z-[90] flex items-center gap-3 rounded-full bg-dv-teal-900 py-2 pl-2 pr-2 text-white shadow-[0_18px_40px_-12px_rgba(23,65,74,0.6)] transition-transform hover:-translate-y-0.5 sm:bottom-6 sm:right-6 sm:pr-5"
          >
            <VitaOrb size="md" />
            <span className="hidden text-left sm:block">
              <span className="block text-sm font-semibold leading-tight">Ask Vita</span>
              <span className="block text-[11px] leading-tight text-white/65">Shopping assistant</span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Panel */}
      <AnimatePresence>
        {open && (
          <motion.section
            aria-label="Vita, the shopping assistant"
            role="dialog"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.45, ease: EASE }}
            style={{ transformOrigin: "bottom right" }}
            className="fixed inset-2 z-[90] flex flex-col overflow-hidden rounded-[1.75rem] bg-dv-mint-50 shadow-[0_40px_80px_-24px_rgba(23,65,74,0.55)] ring-1 ring-dv-teal-900/10 sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(680px,calc(100dvh-3rem))] sm:w-[410px]"
          >
            {/* Header */}
            <header className="relative isolate overflow-hidden bg-dv-teal-900 px-5 pb-5 pt-4 text-white">
              <div
                aria-hidden
                className="absolute -right-16 -top-20 -z-10 h-48 w-48 rounded-full bg-dv-plum-500/45 blur-3xl"
              />
              <div
                aria-hidden
                className="absolute -bottom-24 -left-10 -z-10 h-40 w-40 rounded-full bg-dv-teal-500/40 blur-3xl"
              />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <VitaOrb size="lg" />
                  <div>
                    <p className="font-display text-lg font-semibold leading-tight">Vita</p>
                    <p className="flex items-center gap-1.5 text-xs text-white/70">
                      <span className="relative flex h-2 w-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-60 motion-reduce:animate-none" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" />
                      </span>
                      Dentivital shopping assistant
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={reset}
                    aria-label="Start a new chat"
                    title="New chat"
                    className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close assistant"
                    className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </header>

            {/* Messages */}
            <div
              ref={listRef}
              className="-mt-3 flex-1 space-y-5 overflow-y-auto overscroll-contain rounded-t-[1.5rem] bg-dv-mint-50 px-4 pb-4 pt-6"
            >
              {turns.map((t, i) =>
                t.role === "user" ? (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, ease: EASE }}
                    className="flex justify-end"
                  >
                    <div className="max-w-[82%] whitespace-pre-wrap rounded-[1.25rem] rounded-br-md bg-gradient-to-br from-dv-plum-500 to-dv-plum-600 px-4 py-2.5 text-sm leading-relaxed text-white shadow-[0_8px_20px_-10px_rgba(127,47,122,0.6)]">
                      {t.content}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, ease: EASE }}
                    className="flex gap-2.5"
                  >
                    <VitaOrb size="sm" className="mt-0.5" />
                    <div className="min-w-0 max-w-[86%] flex-1 space-y-3">
                      <div className="rounded-[1.25rem] rounded-tl-md bg-white px-4 py-3 text-sm leading-relaxed text-dv-ink shadow-[0_6px_18px_-12px_rgba(23,65,74,0.35)] ring-1 ring-dv-line">
                        {t.fresh ? (
                          <TypedText
                            text={t.content}
                            onProgress={scrollToEnd}
                            onDone={() =>
                              setTurns((all) => all.map((x, j) => (j === i ? { ...x, fresh: false } : x)))
                            }
                          />
                        ) : (
                          <ChatMarkdown text={t.content} />
                        )}
                      </div>

                      {!t.fresh && t.ui?.products?.length ? (
                        <div className="-mr-4 flex snap-x gap-3 overflow-x-auto pb-1 pr-4 [scrollbar-width:none]">
                          {t.ui.products.map((p) => (
                            <ProductTile key={p.id} product={p} onAdd={() => addToCart(p)} />
                          ))}
                        </div>
                      ) : null}

                      {!t.fresh &&
                        t.ui?.cartSuggestions?.map(({ product, quantity }) => (
                          <button
                            key={`cart-${product.id}`}
                            type="button"
                            onClick={() => addToCart(product, quantity)}
                            className="dv-btn dv-btn-primary w-full !py-2.5 text-sm"
                          >
                            <ShoppingBag className="h-4 w-4" />
                            Add {quantity > 1 ? `${quantity} × ` : ""}
                            {product.name}
                          </button>
                        ))}

                      {!t.fresh && t.ui?.ticketCreated && (
                        <p className="inline-flex items-center gap-1.5 rounded-full bg-dv-success-bg px-3 py-1 text-xs font-medium text-dv-success">
                          <LifeBuoy className="h-3.5 w-3.5" /> Sent to our support team
                        </p>
                      )}
                    </div>
                  </motion.div>
                )
              )}

              {busy && (
                <div className="flex gap-2.5" role="status" aria-label="Vita is writing a reply">
                  <VitaOrb size="sm" className="mt-0.5" thinking />
                  <div className="flex items-center gap-1.5 rounded-[1.25rem] rounded-tl-md bg-white px-4 py-3.5 ring-1 ring-dv-line">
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
                <div className="space-y-2 pl-[2.375rem]">
                  {STARTERS.map(({ icon: Icon, label }, i) => (
                    <motion.button
                      key={label}
                      type="button"
                      onClick={() => void send(label)}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.15 + i * 0.07, duration: 0.4, ease: EASE }}
                      className="group flex w-full items-center gap-3 rounded-2xl border border-dv-line bg-white px-3.5 py-2.5 text-left text-sm text-dv-teal-900 transition-all hover:-translate-y-0.5 hover:border-dv-plum-500/40 hover:shadow-soft"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-dv-plum-100 text-dv-plum-500 transition-colors group-hover:bg-dv-plum-500 group-hover:text-white">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      {label}
                    </motion.button>
                  ))}
                </div>
              )}
            </div>

            {/* Composer */}
            <form onSubmit={onSubmit} className="bg-dv-mint-50 px-3 pb-3 pt-1">
              <div className="flex items-end gap-2 rounded-[1.5rem] bg-white p-1.5 pl-4 shadow-[0_10px_24px_-16px_rgba(23,65,74,0.45)] ring-1 ring-dv-line focus-within:ring-2 focus-within:ring-dv-teal-500/50">
                <textarea
                  ref={inputRef}
                  value={input}
                  rows={1}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send(input);
                    }
                  }}
                  placeholder="Ask about products, shipping or an order"
                  maxLength={1000}
                  aria-label="Message Vita"
                  className="max-h-28 min-h-[2.5rem] flex-1 resize-none bg-transparent py-2.5 text-sm text-dv-ink outline-none placeholder:text-dv-ink-soft/70 focus:outline-none focus-visible:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy || !input.trim()}
                  aria-label="Send"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-dv-plum-500 text-white transition-all hover:bg-dv-plum-600 disabled:bg-dv-line-strong disabled:text-white"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2 text-center text-[10.5px] text-dv-ink-soft/80">
                Vita is an AI assistant and can make mistakes.
              </p>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}

/** Vita's avatar: a soft orb that slowly shifts colour, and spins while thinking. */
function VitaOrb({
  size,
  className = "",
  thinking = false,
}: {
  size: "sm" | "md" | "lg";
  className?: string;
  thinking?: boolean;
}) {
  const dims = { sm: "h-7 w-7", md: "h-10 w-10", lg: "h-11 w-11" }[size];
  const icon = { sm: "h-3.5 w-3.5", md: "h-4 w-4", lg: "h-5 w-5" }[size];
  return (
    <span className={`relative flex shrink-0 items-center justify-center ${dims} ${className}`}>
      <span
        aria-hidden
        className={`absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,#458c9a,#7f2f7a,#387a5b,#86bac3,#458c9a)] ${
          thinking ? "animate-spin" : "animate-dv-spin-slow"
        } motion-reduce:animate-none`}
      />
      <span aria-hidden className="absolute inset-[2px] rounded-full bg-dv-teal-900" />
      <Sparkles className={`relative text-white ${icon}`} />
    </span>
  );
}

function ProductTile({ product, onAdd }: { product: AgentProduct; onAdd: () => void }) {
  return (
    <div className="w-40 shrink-0 snap-start overflow-hidden rounded-2xl bg-white ring-1 ring-dv-line">
      <Link href={product.url} className="relative block aspect-square bg-dv-mint-100">
        {product.image ? (
          <Image src={product.image} alt={product.name} fill sizes="160px" className="object-contain p-3" />
        ) : null}
        {!product.inStock && (
          <span className="absolute left-2 top-2 rounded-full bg-dv-ink px-2 py-0.5 text-[10px] font-semibold text-white">
            Sold out
          </span>
        )}
      </Link>
      <div className="p-3">
        <Link
          href={product.url}
          className="line-clamp-2 min-h-[2.5em] text-xs font-semibold leading-snug text-dv-teal-900 hover:underline"
        >
          {product.name}
        </Link>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-sm font-semibold text-dv-teal-900">
            {product.priceLabel}
            {product.compareAtPriceLabel && (
              <span className="ml-1 text-[11px] font-normal text-dv-ink-soft line-through">
                {product.compareAtPriceLabel}
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={onAdd}
            disabled={!product.inStock}
            aria-label={`Add ${product.name} to cart`}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-dv-teal-900 text-white transition-colors hover:bg-dv-plum-500 disabled:opacity-40"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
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
    <div className="relative">
      <ChatMarkdown text={words.slice(0, count).join("")} />
      {count < words.length && (
        <span
          aria-hidden
          className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[2px] bg-dv-teal-500 motion-safe:animate-pulse"
        />
      )}
    </div>
  );
}
