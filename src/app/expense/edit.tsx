import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { AppText, Button, Card, DateField, Divider, LoadingView, Screen, SectionHeader, SegmentedControl, SelectField, TextField } from '@/components/ui';
import { deleteExpense, getExpense, getGroup, listParticipants, saveExpense } from '@/db/repositories';
import { computeShares, parsePercentBp, type SplitType } from '@/features/split';
import { confirmDestructive, notify } from '@/lib/confirm';
import { todayKey } from '@/lib/date';
import { formatMoney, getCurrency, parseAmount, toInputString } from '@/lib/money';
import { useTheme } from '@/theme/ThemeProvider';
import type { Participant } from '@/types/models';

export default function EditExpense() {
  const db = useSQLiteContext();
  const { colors, spacing } = useTheme();
  const { groupId, id } = useLocalSearchParams<{ groupId: string; id?: string }>();
  const [people, setPeople] = useState<Participant[] | null>(null);
  const [currencyCode, setCurrencyCode] = useState('USD');
  const [title, setTitle] = useState('');
  const [amountText, setAmountText] = useState('');
  const [paidBy, setPaidBy] = useState<string | null>(null);
  const [date, setDate] = useState(todayKey());
  const [notes, setNotes] = useState('');
  const [type, setType] = useState<SplitType>('equal');
  const [included, setIncluded] = useState<Set<string>>(new Set());
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<{ title?: string; amount?: string; paidBy?: string; split?: string }>({});
  const [saving, setSaving] = useState(false);
  const currency = getCurrency(currencyCode);

  useEffect(() => {
    (async () => {
      const [g, ps] = await Promise.all([getGroup(db, groupId), listParticipants(db, groupId)]);
      const cur = getCurrency(g?.currency ?? 'USD');
      if (g) setCurrencyCode(g.currency);
      if (id) {
        const e = await getExpense(db, id);
        if (e) {
          setTitle(e.title);
          setAmountText(toInputString(e.amount, cur.decimals));
          setPaidBy(e.paidBy);
          setDate(e.date);
          setNotes(e.notes);
          setType(e.splitType);
          const inc = e.shares.filter((s) => e.splitType !== 'equal' || s.shareAmount > 0);
          setIncluded(new Set(inc.map((s) => s.participantId)));
          const v: Record<string, string> = {};
          for (const s of e.shares) {
            if (e.splitType === 'exact') v[s.participantId] = toInputString(s.shareAmount, cur.decimals);
            if (e.splitType === 'percent') v[s.participantId] = String((s.inputValue ?? 0) / 100);
          }
          setValues(v);
        }
      } else {
        setIncluded(new Set(ps.map((p) => p.id)));
        setPaidBy(ps[0]?.id ?? null);
      }
      setPeople(ps);
    })();
  }, [db, groupId, id]);

  const amount = parseAmount(amountText, currency.decimals);
  const ids = useMemo(() => (people ?? []).filter((p) => included.has(p.id)).map((p) => p.id), [people, included]);

  const parsedValues = useMemo(() => {
    const out: Record<string, number> = {};
    let invalid = false;
    for (const pid of ids) {
      const raw = values[pid] ?? '';
      const v = type === 'percent' ? parsePercentBp(raw) : raw.trim() === '' ? 0 : parseAmount(raw, currency.decimals);
      if (v === null) invalid = true;
      else out[pid] = v;
    }
    return { out, invalid };
  }, [ids, values, type, currency.decimals]);

  const preview = amount && amount > 0 && !parsedValues.invalid ? computeShares(amount, type, ids, parsedValues.out) : null;
  const allocated = ids.reduce((a, pid) => a + (parsedValues.out[pid] ?? 0), 0);

  const toggle = (pid: string) => {
    const next = new Set(included);
    if (next.has(pid)) next.delete(pid);
    else next.add(pid);
    setIncluded(next);
    setErrors((e) => ({ ...e, split: undefined }));
  };

  const onSave = async () => {
    const e: typeof errors = {};
    if (!title.trim()) e.title = 'What was this for?';
    if (amount === null || amount <= 0) e.amount = 'Enter an amount greater than zero.';
    if (!paidBy) e.paidBy = 'Who paid?';
    if (parsedValues.invalid) e.split = type === 'percent' ? 'Enter valid percentages.' : 'Enter valid amounts.';
    const result = amount && amount > 0 && !parsedValues.invalid ? computeShares(amount, type, ids, parsedValues.out) : null;
    if (result && !result.ok) e.split = result.error;
    setErrors(e);
    if (Object.keys(e).length || !result || !result.ok) return;
    setSaving(true);
    try {
      await saveExpense(db, { id, groupId, title, amount: amount!, paidBy: paidBy!, date, splitType: type, notes }, result.shares, parsedValues.out);
      router.back();
    } catch (err) {
      notify('Could not save', err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  if (!people) return <LoadingView />;

  return (
    <>
      <Stack.Screen options={{ title: id ? 'Edit expense' : 'Add expense' }} />
      <Screen bottomInset footer={<Button title={id ? 'Save changes' : 'Add expense'} size="lg" onPress={onSave} loading={saving} />}>
        <TextField label="Title" value={title} onChangeText={setTitle} placeholder="e.g. Groceries" error={errors.title} maxLength={60} autoFocus={!id} />
        <TextField label="Amount" value={amountText} onChangeText={setAmountText} keyboardType="decimal-pad" prefix={currency.symbol} error={errors.amount} placeholder="0" style={{ fontSize: 20, fontWeight: '600' }} />
        <SelectField label="Paid by" value={paidBy} onChange={setPaidBy} error={errors.paidBy} options={people.map((p) => ({ value: p.id, label: p.name }))} />
        <DateField label="Date" value={date} onChange={setDate} />

        <SectionHeader title="Split" />
        <SegmentedControl
          value={type}
          onChange={(t) => {
            setType(t);
            setErrors((e) => ({ ...e, split: undefined }));
          }}
          options={[
            { value: 'equal', label: 'Equally' },
            { value: 'exact', label: 'Amounts' },
            { value: 'percent', label: 'Percent' },
          ]}
        />
        <Card>
          {people.map((p, i) => {
            const on = included.has(p.id);
            const share = preview && preview.ok ? preview.shares.find((s) => s.participantId === p.id)?.shareAmount : undefined;
            return (
              <View key={p.id}>
                {i ? <Divider /> : null}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm }}>
                  <Pressable
                    onPress={() => toggle(p.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`Include ${p.name}`}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1, minHeight: 44 }}
                  >
                    <Ionicons name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? colors.primary : colors.textSubtle} />
                    <Avatar participant={p} size={32} />
                    <View style={{ flex: 1 }}>
                      <AppText variant="subheading" tone={on ? 'default' : 'subtle'}>
                        {p.name}
                      </AppText>
                      {!on ? (
                        <AppText variant="caption" tone="subtle">
                          Not included
                        </AppText>
                      ) : type === 'equal' || share !== undefined ? (
                        <AppText variant="caption" tone="muted">
                          {share !== undefined ? formatMoney(share, currencyCode) : '—'}
                        </AppText>
                      ) : null}
                    </View>
                  </Pressable>
                  {on && type !== 'equal' ? (
                    <TextField
                      containerStyle={{ width: 120 }}
                      value={values[p.id] ?? ''}
                      onChangeText={(v) => {
                        setValues({ ...values, [p.id]: v });
                        setErrors((e) => ({ ...e, split: undefined }));
                      }}
                      keyboardType="decimal-pad"
                      prefix={type === 'exact' ? currency.symbol : undefined}
                      suffix={type === 'percent' ? '%' : undefined}
                      placeholder="0"
                      accessibilityLabel={`${p.name} ${type === 'percent' ? 'percent' : 'amount'}`}
                    />
                  ) : null}
                </View>
              </View>
            );
          })}
        </Card>
        {type === 'exact' && amount ? (
          <AppText variant="caption" tone={allocated === amount ? 'success' : 'muted'}>
            {formatMoney(allocated, currencyCode)} of {formatMoney(amount, currencyCode)} assigned{allocated !== amount ? ` · ${formatMoney(Math.abs(amount - allocated), currencyCode)} ${amount > allocated ? 'left' : 'too much'}` : ''}
          </AppText>
        ) : null}
        {type === 'percent' ? (
          <AppText variant="caption" tone={allocated === 10000 ? 'success' : 'muted'}>
            {(allocated / 100).toFixed(2).replace(/\.?0+$/, '')}% of 100% assigned
          </AppText>
        ) : null}
        {errors.split ? (
          <AppText variant="label" tone="danger">
            {errors.split}
          </AppText>
        ) : null}
        <TextField label="Notes (optional)" value={notes} onChangeText={setNotes} multiline maxLength={300} />
        {id ? (
          <Button
            title="Delete expense"
            variant="danger"
            icon="trash-outline"
            onPress={async () => {
              if (await confirmDestructive('Delete expense?', 'Balances will be recalculated.')) {
                await deleteExpense(db, id);
                router.back();
              }
            }}
          />
        ) : null}
      </Screen>
    </>
  );
}
