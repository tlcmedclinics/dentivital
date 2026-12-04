import type { ReactNode } from "react";

/**
 * Renders the small subset of Markdown that chat models use: **bold**,
 * *italic*, `code`, bullet and numbered lists, and paragraphs. Builds React
 * elements directly (no HTML injection), so it's safe for model output.
 * Unclosed markers, which appear while a reply is still being typed out, are
 * simply hidden.
 */
export default function ChatMarkdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const lines = text.replace(/\r/g, "").split("\n");
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];

  const flushPara = () => {
    if (para.length) {
      blocks.push(
        <p key={`p${blocks.length}`} className="[&:not(:first-child)]:mt-2.5">
          {inline(para.join(" "))}
        </p>
      );
      para = [];
    }
  };
  const flushList = () => {
    if (list) {
      const Tag = list.ordered ? "ol" : "ul";
      blocks.push(
        <Tag
          key={`l${blocks.length}`}
          className={`space-y-1.5 pl-5 [&:not(:first-child)]:mt-2.5 ${
            list.ordered ? "list-decimal marker:font-semibold marker:text-dv-plum-500" : "list-disc marker:text-dv-plum-500"
          }`}
        >
          {list.items.map((item, i) => (
            <li key={i} className="pl-0.5">
              {inline(item)}
            </li>
          ))}
        </Tag>
      );
      list = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    const heading = /^\s*#{1,6}\s+(.*)$/.exec(line);

    if (bullet || numbered) {
      flushPara();
      const ordered = Boolean(numbered);
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push((bullet ?? numbered)![1]);
    } else if (!line.trim()) {
      flushPara();
      flushList();
    } else {
      flushList();
      para.push(heading ? `**${heading[1]}**` : line.trim());
    }
  }
  flushPara();
  flushList();

  return <>{blocks}</>;
}

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  // **bold**, *italic* / _italic_, `code`
  const re = /\*\*([^*]+)\*\*|\*([^*\s][^*]*?)\*|_([^_\s][^_]*?)_|`([^`]+)`/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(clean(text.slice(last, m.index)));
    const key = `${m.index}`;
    if (m[1] !== undefined)
      out.push(
        <strong key={key} className="font-semibold text-dv-teal-900">
          {m[1]}
        </strong>
      );
    else if (m[2] !== undefined || m[3] !== undefined)
      out.push(<em key={key}>{m[2] ?? m[3]}</em>);
    else
      out.push(
        <code key={key} className="rounded bg-dv-mint-100 px-1 py-0.5 text-[0.92em] text-dv-teal-900">
          {m[4]}
        </code>
      );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(clean(text.slice(last)));
  return out;
}

/** Hides leftover markers, e.g. a "**" whose closing pair hasn't arrived yet. */
function clean(s: string) {
  return s.replace(/\*\*|`/g, "").replace(/(^|\s)\*(?=\S)/g, "$1");
}
