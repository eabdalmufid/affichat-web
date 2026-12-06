import React from 'react';
import { parseBlocks, parseInline, type Inline } from '../utils/wa-format';

const renderInline = (nodes: Inline[], links: boolean): React.ReactNode =>
  nodes.map((n, i) => {
    if (typeof n === 'string') return n;
    switch (n.t) {
      case 'b':
        return (
          <strong key={i} style={{ fontWeight: 600 }}>
            {renderInline(n.c, links)}
          </strong>
        );
      case 'i':
        return <em key={i}>{renderInline(n.c, links)}</em>;
      case 's':
        return <s key={i}>{renderInline(n.c, links)}</s>;
      case 'mono':
        return (
          <code key={i} style={{ fontFamily: 'ui-monospace, monospace', fontSize: '0.9em' }}>
            {n.c}
          </code>
        );
      case 'code':
        return (
          <code
            key={i}
            style={{
              fontFamily: 'ui-monospace, monospace',
              fontSize: '0.88em',
              backgroundColor: 'var(--bg-muted)',
              padding: '1px 5px',
              borderRadius: '4px',
            }}
          >
            {n.c}
          </code>
        );
      case 'mention':
        return (
          <span key={i} style={{ fontWeight: 600, color: 'var(--accent)' }}>
            @{n.c}
          </span>
        );
      case 'link':
        return links ? (
          <a
            key={i}
            href={n.href}
            target="_blank"
            rel="noreferrer"
            style={{
              color: 'var(--accent)',
              textDecoration: 'underline',
              textUnderlineOffset: '2px',
              wordBreak: 'break-all',
            }}
          >
            {n.c}
          </a>
        ) : (
          n.c
        );
    }
  });

export const waInline = (text: string): React.ReactNode => renderInline(parseInline(text), false);

export const WaText: React.FC<{
  text: string;
  mentions?: Record<string, string>;
  style?: React.CSSProperties;
}> = ({ text, mentions, style }) => (
  <div
    style={{
      wordBreak: 'break-word',
      overflowWrap: 'anywhere',
      whiteSpace: 'pre-wrap',
      lineHeight: 1.5,
      ...style,
    }}
  >
    {parseBlocks(text).map((b, i) => {
      if (b.t === 'ul' || b.t === 'ol') {
        const Tag = b.t;
        return (
          <Tag
            key={i}
            start={b.start}
            style={{
              paddingLeft: b.t === 'ul' ? '18px' : '22px',
              margin: '2px 0',
            }}
          >
            {b.lines.map((line, j) => (
              <li key={j}>{renderInline(parseInline(line, mentions), true)}</li>
            ))}
          </Tag>
        );
      }
      if (b.t === 'quote') {
        return (
          <blockquote
            key={i}
            style={{
              margin: '4px 0',
              borderLeft: '3px solid var(--border-strong)',
              paddingLeft: '8px',
              color: 'var(--text-secondary)',
            }}
          >
            {renderInline(parseInline(b.lines.join('\n'), mentions), true)}
          </blockquote>
        );
      }
      return <p key={i}>{renderInline(parseInline(b.lines.join('\n'), mentions), true)}</p>;
    })}
  </div>
);
