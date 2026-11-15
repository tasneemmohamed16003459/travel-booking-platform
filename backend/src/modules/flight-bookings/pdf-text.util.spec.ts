import { pdfTextRuns } from './pdf-text.util';

describe('PDF bidirectional text', () => {
  it('leaves Latin names, accents and numbers in reading order', () => {
    expect(pdfTextRuns('2. Zoë Müller (adult)')).toEqual([
      { text: '2. Zoë Müller (adult)', rtl: false },
    ]);
  });

  it('keeps Arabic words together for shaping without reversing English labels', () => {
    expect(pdfTextRuns('1. أحمد محمد (adult)')).toEqual([
      { text: '1. ', rtl: false },
      { text: 'أحمد محمد', rtl: true },
      { text: ' (adult)', rtl: false },
    ]);
  });

  it('separates mixed Arabic and Latin names so Latin letters stay left to right', () => {
    expect(pdfTextRuns('1. محمد Ali أحمد (adult)')).toEqual([
      { text: '1. ', rtl: false },
      { text: 'محمد', rtl: true },
      { text: ' Ali ', rtl: false },
      { text: 'أحمد', rtl: true },
      { text: ' (adult)', rtl: false },
    ]);
  });

  it('mirrors brackets within Arabic text for the RTL glyph run', () => {
    expect(pdfTextRuns('أحمد (محمد)')).toEqual([
      { text: 'أحمد )محمد(', rtl: true },
    ]);
    expect(pdfTextRuns('')).toEqual([{ text: '', rtl: false }]);
  });
});
