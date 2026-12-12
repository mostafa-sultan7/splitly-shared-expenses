import type { SQLiteDatabase } from 'expo-sqlite';

import { listParticipants, saveExpense, saveGroup } from '@/db/repositories';
import { computeShares } from '@/features/split';
import { addDays, todayKey } from '@/lib/date';

export async function loadSampleGroup(db: SQLiteDatabase): Promise<void> {
  const id = await saveGroup(db, { name: 'Lisbon weekend', currency: 'EUR', icon: 'airplane' }, [
    { name: 'Maya', avatar: '🦊', color: '#F97316' },
    { name: 'Omar', avatar: '', color: '#3B82F6' },
    { name: 'Lena', avatar: '🌸', color: '#EC4899' },
    { name: 'Sam', avatar: '', color: '#22C55E' },
  ]);
  const [maya, omar, lena, sam] = await listParticipants(db, id);
  if (!maya || !omar || !lena || !sam) return;
  const all = [maya.id, omar.id, lena.id, sam.id];
  const t = todayKey();
  const items: { title: string; amount: number; paidBy: string; ids: string[]; date: string }[] = [
    { title: 'Apartment (2 nights)', amount: 32000, paidBy: maya.id, ids: all, date: addDays(t, -3) },
    { title: 'Dinner at Time Out Market', amount: 11850, paidBy: omar.id, ids: all, date: addDays(t, -3) },
    { title: 'Tram tickets', amount: 2560, paidBy: lena.id, ids: all, date: addDays(t, -2) },
    { title: 'Pastéis de nata', amount: 1000, paidBy: sam.id, ids: [maya.id, lena.id, sam.id], date: addDays(t, -2) },
    { title: 'Sintra day trip', amount: 9375, paidBy: maya.id, ids: [maya.id, omar.id, lena.id], date: addDays(t, -1) },
  ];
  for (const it of items) {
    const r = computeShares(it.amount, 'equal', it.ids);
    if (r.ok) await saveExpense(db, { groupId: id, title: it.title, amount: it.amount, paidBy: it.paidBy, date: it.date, splitType: 'equal', notes: '' }, r.shares, {});
  }
}
