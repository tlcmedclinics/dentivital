"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Bot, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import Badge from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import { useUI } from "@/context/UIContext";
import { formatDateTime } from "@/lib/format";

export type KnowledgeRow = {
  _id: string;
  title: string;
  category: string;
  content: string;
  active: boolean;
  updatedAt?: string;
};

export type ConversationRow = {
  _id: string;
  conversationId: string;
  email?: string | null;
  turns: { role: "user" | "assistant"; content: string; tools?: string[]; at: string }[];
  toolCalls: number;
  failures: number;
  handedOff: boolean;
  updatedAt?: string;
};

const CATEGORIES = ["shipping", "returns", "refunds", "how-to-use", "safety", "brand", "general"];

type Draft = { _id?: string; title: string; category: string; content: string; active: boolean };
const EMPTY: Draft = { title: "", category: "shipping", content: "", active: true };

export default function AssistantManager({
  docs,
  conversations,
}: {
  docs: KnowledgeRow[];
  conversations: ConversationRow[];
}) {
  const router = useRouter();
  const { toast, confirm } = useUI();
  const [tab, setTab] = useState<"knowledge" | "conversations">("knowledge");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [openConv, setOpenConv] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    try {
      const { _id, ...body } = draft;
      const res = await fetch(_id ? `/api/admin/knowledge/${_id}` : "/api/admin/knowledge", {
        method: _id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Couldn't save.");
      toast.success(_id ? "Document updated" : "Document added", draft.title);
      setDraft(null);
      router.refresh();
    } catch (err) {
      toast.error("Couldn't save", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  }

  async function toggle(doc: KnowledgeRow) {
    const res = await fetch(`/api/admin/knowledge/${doc._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !doc.active }),
    });
    if (res.ok) router.refresh();
    else toast.error("Couldn't update that document");
  }

  async function remove(doc: KnowledgeRow) {
    const ok = await confirm({
      title: "Delete this document?",
      description: `The assistant will stop using "${doc.title}". This can't be undone.`,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/knowledge/${doc._id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Document deleted");
      router.refresh();
    } else toast.error("Couldn't delete that document");
  }

  return (
    <div>
      <div className="mb-6 flex gap-2">
        {(["knowledge", "conversations"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-2 text-sm ${
              tab === t ? "bg-dv-teal-900 text-white" : "border border-dv-line bg-white text-dv-ink"
            }`}
          >
            {t === "knowledge" ? `Knowledge base (${docs.length})` : `Conversations (${conversations.length})`}
          </button>
        ))}
      </div>

      {tab === "knowledge" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-dv-ink-soft">
              Policies and answers Vita may quote. Your FAQs are included automatically. Prices and
              stock always come live from Products.
            </p>
            <button
              type="button"
              onClick={() => setDraft({ ...EMPTY })}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-dv-teal-900 px-4 py-2 text-sm text-white"
            >
              <Plus className="h-4 w-4" /> Add document
            </button>
          </div>

          {draft && (
            <form onSubmit={save} className="space-y-3 rounded-2xl border border-dv-line bg-white p-5">
              <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
                <input
                  required
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  placeholder="Title, e.g. Return policy"
                  className="rounded-xl border border-dv-line px-3 py-2 text-sm"
                />
                <select
                  value={draft.category}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                  className="rounded-xl border border-dv-line px-3 py-2 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                required
                rows={8}
                value={draft.content}
                onChange={(e) => setDraft({ ...draft, content: e.target.value })}
                placeholder="Write the policy exactly as customers should be told it."
                className="w-full rounded-xl border border-dv-line px-3 py-2 text-sm"
              />
              <label className="flex items-center gap-2 text-sm text-dv-ink">
                <input
                  type="checkbox"
                  checked={draft.active}
                  onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
                />
                Active (assistant may use it)
              </label>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-dv-teal-900 px-4 py-2 text-sm text-white disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="rounded-xl border border-dv-line px-4 py-2 text-sm"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {docs.length === 0 && !draft ? (
            <EmptyState
              title="No documents yet"
              description="Add your shipping, return and refund policies so the assistant can answer them."
            />
          ) : (
            <ul className="divide-y divide-dv-line rounded-2xl border border-dv-line bg-white">
              {docs.map((doc) => (
                <li key={doc._id} className="flex items-start gap-4 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-dv-teal-900">{doc.title}</p>
                      <Badge tone="info">{doc.category}</Badge>
                      {!doc.active && <Badge tone="warning">inactive</Badge>}
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-dv-ink-soft">{doc.content}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggle(doc)}
                      className="rounded-lg px-2 py-1 text-xs text-dv-ink-soft hover:bg-dv-mint-100"
                    >
                      {doc.active ? "Disable" : "Enable"}
                    </button>
                    <button
                      type="button"
                      aria-label="Edit"
                      onClick={() => setDraft({ ...doc })}
                      className="rounded-lg p-2 hover:bg-dv-mint-100"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete"
                      onClick={() => remove(doc)}
                      className="rounded-lg p-2 text-dv-danger hover:bg-dv-danger-bg"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "conversations" &&
        (conversations.length === 0 ? (
          <EmptyState title="No conversations yet" description="Chats from the storefront widget show up here." />
        ) : (
          <ul className="divide-y divide-dv-line rounded-2xl border border-dv-line bg-white">
            {conversations.map((c) => {
              const first = c.turns.find((t) => t.role === "user")?.content ?? "(no message)";
              const isOpen = openConv === c._id;
              return (
                <li key={c._id} className="p-4">
                  <button
                    type="button"
                    onClick={() => setOpenConv(isOpen ? null : c._id)}
                    className="flex w-full items-start justify-between gap-4 text-left"
                  >
                    <div className="min-w-0">
                      <p className="line-clamp-1 font-medium text-dv-teal-900">{first}</p>
                      <p className="mt-0.5 text-xs text-dv-ink-soft">
                        {c.email ?? "Guest"}, {Math.ceil(c.turns.length / 2)} messages, {c.toolCalls} tool
                        calls, {formatDateTime(c.updatedAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      {c.handedOff && <Badge tone="warning">handed off</Badge>}
                      {c.failures > 0 && <Badge tone="danger">{c.failures} errors</Badge>}
                    </div>
                  </button>
                  {isOpen && (
                    <div className="mt-3 space-y-2 rounded-xl bg-dv-mint-50 p-3">
                      {c.turns.map((t, i) => (
                        <div key={i} className="flex gap-2 text-sm">
                          {t.role === "user" ? (
                            <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-dv-ink-soft" />
                          ) : (
                            <Bot className="mt-0.5 h-4 w-4 shrink-0 text-dv-teal-700" />
                          )}
                          <div>
                            <p className="whitespace-pre-wrap text-dv-ink">{t.content}</p>
                            {t.tools?.length ? (
                              <p className="mt-0.5 font-mono text-[11px] text-dv-ink-soft">
                                tools: {t.tools.join(", ")}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ))}
    </div>
  );
}
