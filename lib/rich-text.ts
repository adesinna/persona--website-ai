/**
 * Text in lib/data.ts marks emphasis with **double asterisks**. This is the one parser for it:
 * the page renders the bold parts, and Rick's prompt gets the plain text.
 */
export type Segment = { text: string; bold: boolean };

export function parseBold(text: string): Segment[] {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part) => (/^\*\*[^*]+\*\*$/.test(part) ? { text: part.slice(2, -2), bold: true } : { text: part, bold: false }));
}

export const stripBold = (text: string) =>
  parseBold(text)
    .map((s) => s.text)
    .join("");
