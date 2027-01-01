"use client";

import React from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

export function stripYamlFrontmatter(raw: string): string {
  const text = String(raw || "").trim();
  if (!text.startsWith("---")) return text;
  const endMatch = text.match(/^---\s*\r?\n[\s\S]*?\r?\n---\s*(?:\r?\n|$)/);
  if (!endMatch) return text;
  return text.slice(endMatch[0].length).trim();
}

export function extractMarkdownPreview(raw: string, maxLen = 160): string {
  const stripped = stripYamlFrontmatter(raw)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (stripped.length <= maxLen) return stripped;
  return stripped.slice(0, maxLen).trimEnd() + "...";
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderKatexToHtml(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return `<code>${escapeHtml(expr)}</code>`;
  }
}

function renderInlineHtml(text: string): string {
  const mathTokens: string[] = [];
  let tokenized = String(text || "").replace(
    /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)[^$\n]+?(?<!\s)\$)/g,
    (match) => {
      let expr = match;
      let display = false;
      if (match.startsWith("$$") && match.endsWith("$$")) {
        expr = match.slice(2, -2);
        display = true;
      } else if (match.startsWith("\\[") && match.endsWith("\\]")) {
        expr = match.slice(2, -2);
        display = true;
      } else if (match.startsWith("\\(") && match.endsWith("\\)")) {
        expr = match.slice(2, -2);
      } else if (match.startsWith("$") && match.endsWith("$")) {
        expr = match.slice(1, -1);
      }
      const token = `@@MATH_${mathTokens.length}@@`;
      mathTokens.push(renderKatexToHtml(expr, display));
      return token;
    }
  );

  tokenized = escapeHtml(tokenized)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-[#146ef5] underline font-medium">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong class="font-bold text-gray-900">$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em class="italic">$1</em>')
    .replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-gray-100 text-gray-800 text-[0.9em] font-mono">$1</code>');

  return tokenized.replace(/@@MATH_(\d+)@@/g, (_, idx) => mathTokens[Number(idx)] || "");
}

function InlineRichText({ text, className }: { text: string; className?: string }) {
  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: renderInlineHtml(text) }}
    />
  );
}

interface MarkdownLessonRendererProps {
  content: string;
  resolvedAssets?: Record<string, string>;
  offlineBadge?: boolean;
}

export function MarkdownLessonRenderer({
  content,
  resolvedAssets,
  offlineBadge = false,
}: MarkdownLessonRendererProps) {
  const stripped = stripYamlFrontmatter(content);
  if (!stripped) {
    return (
      <p className="text-sm text-gray-500 italic">
        Lesson content is not available yet.
      </p>
    );
  }

  // Backward compatibility for legacy HTML-authored notes
  if (/^<(?:p|div|h1|h2|h3|section|article|ul|ol)\b/i.test(stripped)) {
    return (
      <div
        className="prose prose-lg max-w-none text-gray-800 leading-relaxed"
        dangerouslySetInnerHTML={{ __html: stripped }}
      />
    );
  }

  const lines = stripped.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Display math block $$...$$ or \[...\]
    if (trimmed.startsWith("$$") || trimmed.startsWith("\\[")) {
      const closeDelim = trimmed.startsWith("$$") ? "$$" : "\\]";
      let expr = trimmed.slice(2);
      if (expr.endsWith(closeDelim) && expr.length >= 2) {
        expr = expr.slice(0, -2);
        i++;
      } else {
        const buf = [expr];
        i++;
        while (i < lines.length) {
          const next = lines[i].trim();
          if (next.endsWith(closeDelim)) {
            buf.push(next.slice(0, -2));
            i++;
            break;
          }
          buf.push(next);
          i++;
        }
        expr = buf.join("\n");
      }
      blocks.push(
        <div
          key={`math-${i}`}
          className="my-4 py-3 px-4 rounded-xl bg-gray-50 border border-gray-100 overflow-x-auto text-center"
          dangerouslySetInnerHTML={{ __html: renderKatexToHtml(expr, true) }}
        />
      );
      continue;
    }

    // Image ![alt](src)
    const imgMatch = trimmed.match(/^!\[(.*?)\]\((.*?)\)$/);
    if (imgMatch) {
      const alt = imgMatch[1] || "Lesson diagram";
      const assetKey = imgMatch[2];
      const resolvedSrc = resolvedAssets?.[assetKey] || assetKey;
      blocks.push(
        <div
          key={`img-${i}`}
          className="my-5 rounded-2xl overflow-hidden border border-gray-200 bg-gray-50 p-3"
        >
          <img
            src={resolvedSrc}
            alt={alt}
            referrerPolicy="no-referrer"
            loading="lazy"
            className="w-full h-auto max-h-[420px] rounded-xl object-contain mx-auto"
          />
          <p className="text-xs text-gray-500 font-semibold mt-2 text-center">
            {alt}
            {offlineBadge && (
              <>
                {" "}
                •{" "}
                <span className="text-emerald-700">
                  Cached Offline ({assetKey})
                </span>
              </>
            )}
          </p>
        </div>
      );
      i++;
      continue;
    }

    // Headings
    const hMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const text = hMatch[2];
      const cls =
        level === 1
          ? "text-2xl md:text-3xl font-extrabold text-gray-900 pt-2 pb-1"
          : level === 2
            ? "text-xl font-bold text-[#146ef5] pt-4 pb-1 border-b border-gray-100"
            : level === 3
              ? "text-lg font-bold text-gray-900 pt-2"
              : "text-base font-bold text-gray-800 pt-1";
      blocks.push(
        <div key={`h-${i}`} className={cls}>
          <InlineRichText text={text} />
        </div>
      );
      i++;
      continue;
    }

    // Markdown Table
    if (
      trimmed.startsWith("|") &&
      i + 1 < lines.length &&
      /^\|\s*[-:]+/.test(lines[i + 1].trim())
    ) {
      const parseRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => c.trim());
      const headers = parseRow(trimmed);
      i += 2; // skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(parseRow(lines[i]));
        i++;
      }
      blocks.push(
        <div key={`tbl-${i}`} className="my-4 overflow-x-auto rounded-xl border border-gray-200">
          <table className="w-full text-sm text-left border-collapse">
            <thead className="bg-gray-50 text-gray-900 font-bold">
              <tr>
                {headers.map((h, idx) => (
                  <th key={idx} className="px-4 py-2.5 border-b border-gray-200">
                    <InlineRichText text={h} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="border-b border-gray-100 last:border-0">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-4 py-2.5 text-gray-700">
                      <InlineRichText text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="list-disc pl-6 space-y-1.5 text-gray-700">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              <InlineRichText text={item} />
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="list-decimal pl-6 space-y-1.5 text-gray-700">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              <InlineRichText text={item} />
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (coalesce consecutive plain lines)
    const paraLines: string[] = [trimmed];
    i++;
    while (i < lines.length) {
      const next = lines[i].trim();
      if (
        !next ||
        next.startsWith("#") ||
        next.startsWith("$$") ||
        next.startsWith("\\[") ||
        next.startsWith("![") ||
        next.startsWith("|") ||
        /^[-*]\s+/.test(next) ||
        /^\d+\.\s+/.test(next)
      ) {
        break;
      }
      paraLines.push(next);
      i++;
    }
    blocks.push(
      <p key={`p-${i}`} className="text-base text-gray-700 leading-relaxed">
        <InlineRichText text={paraLines.join(" ")} />
      </p>
    );
  }

  return <div className="space-y-4">{blocks}</div>;
}
