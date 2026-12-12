import { computeBalances, computeShares, parsePercentBp, simplifyDebts } from '../split';

const sum = (xs: { shareAmount: number }[]) => xs.reduce((a, b) => a + b.shareAmount, 0);

describe('computeShares', () => {
  it('splits equally with exact rounding', () => {
    const r = computeShares(1000, 'equal', ['a', 'b', 'c']);
    expect(r.ok && r.shares.map((s) => s.shareAmount)).toEqual([334, 333, 333]);
    expect(r.ok && sum(r.shares)).toBe(1000);
  });
  it('supports excluding people by leaving them out', () => {
    const r = computeShares(900, 'equal', ['a', 'c']);
    expect(r.ok && r.shares).toEqual([
      { participantId: 'a', shareAmount: 450 },
      { participantId: 'c', shareAmount: 450 },
    ]);
  });
  it('validates exact amounts against the total', () => {
    expect(computeShares(1000, 'exact', ['a', 'b'], { a: 600, b: 400 }).ok).toBe(true);
    const under = computeShares(1000, 'exact', ['a', 'b'], { a: 600, b: 300 });
    expect(!under.ok && under.error).toMatch(/less than/);
    const over = computeShares(1000, 'exact', ['a', 'b'], { a: 600, b: 500 });
    expect(!over.ok && over.error).toMatch(/more than/);
  });
  it('splits by percentage with exact totals', () => {
    const r = computeShares(1001, 'percent', ['a', 'b', 'c'], { a: 3333, b: 3333, c: 3334 });
    expect(r.ok && sum(r.shares)).toBe(1001);
    const bad = computeShares(1000, 'percent', ['a', 'b'], { a: 5000, b: 4000 });
    expect(!bad.ok && bad.error).toMatch(/90%/);
  });
  it('rejects empty selections and invalid totals', () => {
    expect(computeShares(1000, 'equal', []).ok).toBe(false);
    expect(computeShares(0, 'equal', ['a']).ok).toBe(false);
  });
});

describe('balances and settlement', () => {
  const ids = ['ann', 'bob', 'cat'];
  const expenses = [
    { amount: 9000, paidBy: 'ann', shares: [{ participantId: 'ann', shareAmount: 3000 }, { participantId: 'bob', shareAmount: 3000 }, { participantId: 'cat', shareAmount: 3000 }] },
    { amount: 3000, paidBy: 'bob', shares: [{ participantId: 'bob', shareAmount: 1500 }, { participantId: 'cat', shareAmount: 1500 }] },
  ];

  it('computes paid, fair share and net', () => {
    const b = computeBalances(ids, expenses, []);
    expect(b).toEqual([
      { participantId: 'ann', paid: 9000, share: 3000, sent: 0, received: 0, net: 6000 },
      { participantId: 'bob', paid: 3000, share: 4500, sent: 0, received: 0, net: -1500 },
      { participantId: 'cat', paid: 0, share: 4500, sent: 0, received: 0, net: -4500 },
    ]);
    expect(b.reduce((a, x) => a + x.net, 0)).toBe(0);
  });

  it('produces a minimal settlement plan', () => {
    const plan = simplifyDebts(computeBalances(ids, expenses, []));
    expect(plan).toEqual([
      { from: 'cat', to: 'ann', amount: 4500 },
      { from: 'bob', to: 'ann', amount: 1500 },
    ]);
  });

  it('accounts for recorded payments', () => {
    const b = computeBalances(ids, expenses, [{ fromParticipantId: 'cat', toParticipantId: 'ann', amount: 4500 }]);
    expect(b.find((x) => x.participantId === 'cat')!.net).toBe(0);
    expect(simplifyDebts(b)).toEqual([{ from: 'bob', to: 'ann', amount: 1500 }]);
  });

  it('settles a chain with at most n-1 payments', () => {
    const plan = simplifyDebts([
      { participantId: 'a', net: -1000 },
      { participantId: 'b', net: -250 },
      { participantId: 'c', net: 700 },
      { participantId: 'd', net: 550 },
    ]);
    expect(plan.length).toBeLessThanOrEqual(3);
    const flow = new Map<string, number>();
    for (const t of plan) {
      flow.set(t.from, (flow.get(t.from) ?? 0) + t.amount);
      flow.set(t.to, (flow.get(t.to) ?? 0) - t.amount);
    }
    expect(flow.get('a')).toBe(1000);
    expect(flow.get('b')).toBe(250);
    expect(flow.get('c')).toBe(-700);
    expect(flow.get('d')).toBe(-550);
  });

  it('returns nothing when everyone is settled', () => {
    expect(simplifyDebts([{ participantId: 'a', net: 0 }])).toEqual([]);
  });
});

describe('parsePercentBp', () => {
  it('parses percentages', () => {
    expect(parsePercentBp('33.33')).toBe(3333);
    expect(parsePercentBp('')).toBe(0);
    expect(parsePercentBp('101')).toBeNull();
    expect(parsePercentBp('x')).toBeNull();
  });
});
