import { describe, expect, it } from 'vitest';
import { csvCell, airplayCsv } from './csv';
describe('airplay CSV', () => {
  it('escapes quotes and neutralizes spreadsheet formulas', () => {
    expect(csvCell('a"b')).toBe('"a""b"');
    expect(csvCell('  =1+1')).toBe('"\'  =1+1"');
    expect(csvCell(null)).toBe('""');
  });
  it('labels observations and includes no user data', () => {
    expect(airplayCsv([])).toBe('artist,release,station,country,observed_at,confidence\r\n');
  });
});
