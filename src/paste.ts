import * as Matrix from "./matrix";
import * as Types from "./types";

/**
 * Preserve raw text for single-cell paste. Multi-cell paste uses a
 * clipboard-aware parser that only strips quotes from fields whose quoted
 * content actually contains separators or escaped quotes. Quoted numeric
 * single values keep the legacy behavior and are unquoted.
 */
export function parsePastedText(text: string): Matrix.Matrix<Types.CellBase> {
  if (/[\t\n\r]/.test(text)) {
    return splitClipboardText(text).map((row) => row.map((value) => ({ value })));
  }

  return [[{ value: parseSinglePastedValue(text) }]];
}

function parseSinglePastedValue(text: string): string {
  if (!text.startsWith('"') || !text.endsWith('"')) {
    return text;
  }

  const unquoted = text.slice(1, -1);
  return isNumericValue(unquoted) ? unquoted : text;
}

function isNumericValue(value: string): boolean {
  return /^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(value);
}

/**
 * Split clipboard text into a matrix of strings. Unlike Matrix.split(), a
 * simple quoted field such as `"aa"` keeps its quotes. Quotes are stripped
 * only when the field uses quoted-field syntax for separators or escaped
 * quotes.
 */
function splitClipboardText(text: string): string[][] {
  const rows: string[][] = [];
  const state = {
    currentRow: [] as string[],
    index: 0,
  };

  while (state.index < text.length) {
    const field = parseClipboardField(text, state.index);
    state.currentRow.push(field.value);
    state.index = field.nextIndex;

    if (state.index >= text.length) {
      break;
    }

    if (text[state.index] === "\t") {
      state.index += 1;
      continue;
    }

    const newlineLength = matchNewline(text, state.index);
    if (newlineLength > 0) {
      rows.push(state.currentRow);
      state.currentRow = [];
      state.index += newlineLength;
    }
  }

  rows.push(state.currentRow);
  return rows;
}

type ClipboardFieldResult = { value: string; nextIndex: number };

function parseClipboardField(
  text: string,
  start: number
): ClipboardFieldResult {
  if (text[start] !== '"') {
    return parseLiteralField(text, start);
  }

  const state = {
    unescaped: "",
    hasSpecialContent: false,
    index: start + 1,
  };

  while (state.index < text.length) {
    const ch = text[state.index];

    if (ch === '"') {
      if (text[state.index + 1] === '"') {
        state.unescaped += '"';
        state.hasSpecialContent = true;
        state.index += 2;
        continue;
      }

      const afterQuote = state.index + 1;
      const atBoundary =
        afterQuote >= text.length || isClipboardSeparator(text[afterQuote]);

      if (atBoundary && state.hasSpecialContent) {
        return { value: state.unescaped, nextIndex: afterQuote };
      }

      if (atBoundary) {
        return { value: text.slice(start, afterQuote), nextIndex: afterQuote };
      }

      break;
    }

    if (isClipboardSeparator(ch)) {
      state.hasSpecialContent = true;
    }

    state.unescaped += ch;
    state.index += 1;
  }

  return parseLiteralField(text, start);
}

function parseLiteralField(
  text: string,
  start: number
): ClipboardFieldResult {
  const tabIndex = text.indexOf("\t", start);
  const lineFeedIndex = text.indexOf("\n", start);
  const carriageReturnIndex = text.indexOf("\r", start);
  const nextIndex = Math.min(
    tabIndex === -1 ? text.length : tabIndex,
    lineFeedIndex === -1 ? text.length : lineFeedIndex,
    carriageReturnIndex === -1 ? text.length : carriageReturnIndex
  );
  return { value: text.slice(start, nextIndex), nextIndex };
}

function isClipboardSeparator(ch: string): boolean {
  return ch === "\t" || ch === "\n" || ch === "\r";
}

function matchNewline(text: string, index: number): number {
  if (text[index] === "\r" && text[index + 1] === "\n") {
    return 2;
  }
  if (text[index] === "\n" || text[index] === "\r") {
    return 1;
  }
  return 0;
}
