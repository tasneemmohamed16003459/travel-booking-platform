import bidiFactory from 'bidi-js';

const bidi = bidiFactory();

export interface PdfTextRun {
  text: string;
  rtl: boolean;
}

// PDFKit's default font cache shapes each word separately, reversing Arabic
// word order. Keep complete directional runs for shaping while the Unicode
// algorithm determines their visual order among English labels and numbers.
export function pdfTextRuns(text: string): PdfTextRun[] {
  if (!text) return [{ text: '', rtl: false }];
  const embedding = bidi.getEmbeddingLevels(text, 'ltr');
  const mirrored = bidi.getMirroredCharactersMap(text, embedding.levels);
  const runs: { start: number; end: number; level: number }[] = [];
  const runAt: number[] = [];
  for (let index = 0; index < text.length; index++) {
    if (!index || embedding.levels[index] !== embedding.levels[index - 1]) {
      runs.push({ start: index, end: index, level: embedding.levels[index] });
    }
    runs[runs.length - 1].end = index;
    runAt[index] = runs.length - 1;
  }
  const ordered = [
    ...new Set(
     bidi.getReorderedIndices(text, embedding).map((index: number) => runAt[index]),
    ),
  ];
  return ordered.map((id) => {
    const { start, end, level } = (runs as any)[id];
    let value = '';
    for (let index = start; index <= end; index++)
      value += mirrored.get(index) ?? text[index];
    const rtl = Boolean(level & 1);
    // Fontkit reverses RTL script glyphs itself; punctuation-only runs need
    // their visual order applied here because they have no detectable script.
    if (
      rtl &&
      ![...value].some((char) =>
        ['R', 'AL'].includes(bidi.getBidiCharTypeName(char)),
      )
    )
      value = [...value].reverse().join('');
    return { text: value, rtl };
  });
}
