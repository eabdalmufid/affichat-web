/**
 * WhatsApp text formatting: *bold* _italic_ ~strike~ ```mono``` `code`, @mentions, links,
 * and > quote / - list / 1. list blocks (aligned with wa-gateway inbox formatter).
 */
export type Inline =
  | string
  | { t: 'b' | 'i' | 's'; c: Inline[] }
  | { t: 'mono' | 'code' | 'mention'; c: string }
  | { t: 'link'; c: string; href: string };

export type Block = { t: 'p' | 'quote' | 'ul' | 'ol'; lines: string[]; start?: number };

const STYLE = { '*': 'b', _: 'i', '~': 's' } as const;
const INLINE =
  /```([\s\S]+?)```|`([^`\n]+)`|(?<![\p{L}\p{N}])([*_~])(?!\s)((?:(?!\3).)+?)(?<!\s)\3(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])@(\d+)|((?:https?:\/\/|www\.)\S*[^\s.,:;!?"')\]])/gu;

export const parseInline = (text: string, mentions: Record<string, string> = {}): Inline[] => {
  const out: Inline[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(text.slice(last, idx));
    const [, mono, code, mark, inner, at, url] = m;
    if (mono != null) {
      out.push({ t: 'mono', c: mono });
    } else if (code != null) {
      out.push({ t: 'code', c: code });
    } else if (at) {
      out.push(mentions[at] != null ? { t: 'mention', c: mentions[at] } : m[0]);
    } else if (url) {
      out.push({ t: 'link', c: url, href: url.startsWith('www.') ? `https://${url}` : url });
    } else if (mark && inner != null) {
      out.push({ t: STYLE[mark as keyof typeof STYLE], c: parseInline(inner, mentions) });
    }
    last = idx + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
};

export const parseBlocks = (text: string): Block[] => {
  const blocks: Block[] = [];
  let fence = false;
  for (const line of text.split('\n')) {
    const m = fence ? null : line.match(/^(?:(>) ?|[-*] |(\d+)\. )/);
    if ((line.split('```').length - 1) % 2) fence = !fence;
    const t = !m ? 'p' : m[1] ? 'quote' : m[2] ? 'ol' : 'ul';
    const body = m ? line.slice(m[0].length) : line;
    const prev = blocks.at(-1);
    if (prev?.t === t) {
      prev.lines.push(body);
    } else {
      blocks.push({ t, lines: [body], ...(m?.[2] ? { start: Number(m[2]) } : {}) });
    }
  }
  return blocks;
};
