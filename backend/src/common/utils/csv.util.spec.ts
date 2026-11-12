import { csvCell, toCsv } from './csv.util';

describe('csv.util', () => {
  it('leaves plain values alone', () => {
    expect(csvCell('Salma')).toBe('Salma');
    expect(csvCell(12)).toBe('12');
    expect(csvCell(null)).toBe('');
  });

  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('Rostom, Salma')).toBe('"Rostom, Salma"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('a\nb')).toBe('"a\nb"');
  });

  it('neutralises spreadsheet formulas in text but not negative numbers', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell(-5)).toBe('-5');
  });

  it('builds a file with a BOM, a header and CRLF line breaks', () => {
    expect(toCsv(['name', 'seat'], [['Ali', 1]])).toBe('\uFEFFname,seat\r\nAli,1\r\n');
  });

  it('does not prefix text that merely starts with the letter t', () => {
    expect(csvCell('Tom Smith')).toBe('Tom Smith');
  });

  it('prefixes values that start with a tab', () => {
    expect(csvCell('\tcmd')).toBe("'\tcmd");
  });
});