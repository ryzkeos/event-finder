const SMALL_WORDS = new Set(['a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'of', 'on', 'in', 'at', 'to', 'by', 'up', 'as', 'vs', 'per', 'via', 'off', 'out', 'if']);
const PARTICLES = new Set(['in', 'out', 'up', 'off']);
const PHRASAL = new Set(['sign', 'log', 'check', 'opt', 'zoom', 'clear', 'cut', 'try', 'show', 'hide', 'fill', 'set', 'turn', 'wake', 'pick', 'look']);
const UNITS = new Set(['m', 'km', 'min', 'mins', 's', 'h', 'px']);
const HOLE = '§';
const MAX_TITLE_SENTENCES = 2;

interface Span {
  start: number;
  end: number;
}

function sentence_spans(text: string): Span[] {
  const spans: Span[] = [];
  let start = 0;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char !== '.' && char !== '!' && char !== '?') continue;
    let end = index + 1;
    while (end < text.length && /[.!?"')\]]/.test(text[end])) end += 1;
    const next = text[end];
    const digit_dot = char === '.' && /\d/.test(text[index - 1] ?? '') && /\d/.test(next ?? '');
    if (digit_dot || (next !== undefined && !/\s/.test(next))) continue;
    spans.push({ start, end });
    start = end;
    index = end - 1;
  }
  if (start < text.length) spans.push({ start, end: text.length });
  return spans.filter((span) => /[A-Za-z§]/.test(text.slice(span.start, span.end)));
}

function capitalize_piece(piece: string): string {
  const match = piece.match(/[A-Za-z]/);
  if (!match || match.index === undefined) return piece;
  const rest = piece.slice(match.index + 1);
  if (/[A-Z]/.test(piece.slice(match.index + 1)) ) return piece;
  return piece.slice(0, match.index) + match[0].toUpperCase() + rest;
}

function title_token(token: string, force: boolean, after_number: boolean, previous_word: string): string {
  if (token.includes(HOLE) || /\d/.test(token) || /[@]|:\/\//.test(token) || token.startsWith('#')) return token;
  const bare = token.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
  if (bare.length === 0) return token;
  if (after_number && UNITS.has(bare.toLowerCase())) return token;
  const lower = bare.toLowerCase();
  const particle = PARTICLES.has(lower) && PHRASAL.has(previous_word.replace(/[^A-Za-z]/g, '').toLowerCase());
  if (!token.includes('-') && !force && !particle && SMALL_WORDS.has(lower)) return token.replace(bare, bare.toLowerCase());
  return token
    .split('-')
    .map((piece) => {
      if (/^[A-Z]{2,}[^a-z]*$/.test(piece)) return piece;
      return capitalize_piece(piece);
    })
    .join('-');
}

function title_sentence(text: string): string {
  const parts = text.split(/(\s+)/);
  const word_indexes = parts.map((part, index) => (/\S/.test(part) ? index : -1)).filter((index) => index >= 0);
  const last = word_indexes[word_indexes.length - 1];
  let force_next = true;
  let previous = '';
  return parts
    .map((part, index) => {
      if (!/\S/.test(part)) return part;
      const after_number = /^[\d§][\d.,§]*$/.test(previous);
      const result = title_token(part, force_next || index === last, after_number, previous);
      force_next = /[:]$/.test(part);
      previous = part;
      return result;
    })
    .join('');
}

function sentence_case(text: string, spans: Span[]): string {
  let result = text;
  for (const span of spans) {
    const chunk = result.slice(span.start, span.end);
    const lead = chunk.match(/^\s*/)![0].length;
    const body = chunk.slice(lead);
    if (body.startsWith(HOLE) || /^[a-z]/.test(body) === false) continue;
    result = result.slice(0, span.start + lead) + body[0].toUpperCase() + body.slice(1) + result.slice(span.end);
  }
  return result;
}

export function style_text(text: string): string {
  if (!/[A-Za-z]/.test(text)) return text;
  const spans = sentence_spans(text);
  if (spans.length > MAX_TITLE_SENTENCES) return sentence_case(text, spans);
  let result = text;
  for (const span of spans) result = result.slice(0, span.start) + title_sentence(result.slice(span.start, span.end)) + result.slice(span.end);
  return result;
}

export function style_template(parts: string[]): string[] {
  const joined = parts.join(HOLE);
  const styled = style_text(joined);
  const out: string[] = [];
  let offset = 0;
  parts.forEach((part, index) => {
    out.push(styled.slice(offset, offset + part.length));
    offset += part.length + (index < parts.length - 1 ? 1 : 0);
  });
  return out;
}
