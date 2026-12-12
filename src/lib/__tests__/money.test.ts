import { allocateByWeights, formatMoney, parseAmount, splitEvenly, toInputString } from '../money';

describe('parseAmount', () => {
  it('parses plain and grouped amounts into minor units', () => {
    expect(parseAmount('12')).toBe(1200);
    expect(parseAmount('12.5')).toBe(1250);
    expect(parseAmount('1,234.56')).toBe(123456);
    expect(parseAmount('.99')).toBe(99);
    expect(parseAmount('0.1')).toBe(10);
  });
  it('avoids floating point error', () => {
    expect(parseAmount('0.29')).toBe(29);
    expect(parseAmount('1.005', 3)).toBe(1005);
  });
  it('rejects invalid input', () => {
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('1.234')).toBeNull();
    expect(parseAmount('-5')).toBeNull();
    expect(parseAmount('1.2', 0)).toBeNull();
  });
  it('round-trips through toInputString', () => {
    expect(toInputString(123450)).toBe('1234.5');
    expect(toInputString(5)).toBe('0.05');
    expect(toInputString(500, 0)).toBe('500');
  });
});

describe('formatMoney', () => {
  it('formats with symbol, grouping and decimals', () => {
    expect(formatMoney(123456, 'USD')).toBe('$1,234.56');
    expect(formatMoney(-500, 'EUR')).toBe('−€5.00');
    expect(formatMoney(1500, 'JPY')).toBe('¥1,500');
    expect(formatMoney(1234, 'KWD')).toBe('KWD 1.234');
    expect(formatMoney(100, 'USD', { signed: true })).toBe('+$1.00');
    expect(formatMoney(12_345_600, 'USD', { compact: true })).toBe('$123.5K');
  });
});

describe('splitEvenly', () => {
  it('distributes the remainder so parts sum exactly', () => {
    expect(splitEvenly(1000, 3)).toEqual([334, 333, 333]);
    expect(splitEvenly(1, 4)).toEqual([1, 0, 0, 0]);
    expect(splitEvenly(-10, 3)).toEqual([-4, -3, -3]);
    expect(splitEvenly(10, 0)).toEqual([]);
  });
});

describe('allocateByWeights', () => {
  it('allocates proportionally with exact totals', () => {
    const r = allocateByWeights(1000, [1, 1, 1]);
    expect(r.reduce((a, b) => a + b)).toBe(1000);
    expect(allocateByWeights(10000, [50, 30, 20])).toEqual([5000, 3000, 2000]);
    expect(allocateByWeights(100, [0, 0])).toEqual([50, 50]);
  });
});
