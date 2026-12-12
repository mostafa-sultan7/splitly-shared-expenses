import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useState } from 'react';
import { Share, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { LocalOnlyNote } from '@/components/LocalOnlyNote';
import { AppText, Badge, Button, Card, Divider, IconButton, LoadingView, Screen, SectionHeader, SelectField, Sheet, TextField } from '@/components/ui';
import { deleteSettlement, recordSettlement, setSettlementPaid } from '@/db/repositories';
import { useGroupData } from '@/hooks/useGroupData';
import { confirmDestructive, notify } from '@/lib/confirm';
import { formatDateTime } from '@/lib/date';
import { formatMoney, getCurrency, parseAmount } from '@/lib/money';

export default function Settle() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, reload } = useGroupData(id);
  const [custom, setCustom] = useState<{ from: string | null; to: string | null; amount: string } | null>(null);
  const [error, setError] = useState<string>();

  if (loading || !data) return <LoadingView />;
  const { plan, byId, group, settlements, participants } = data;
  const cur = group.currency;
  const name = (pid: string) => byId.get(pid)?.name ?? 'Unknown';

  const summaryText = () =>
    [
      `${group.name}: settlement summary`,
      `Total spent: ${formatMoney(group.total, cur)}`,
      '',
      ...(plan.length ? plan.map((t) => `• ${name(t.from)} pays ${name(t.to)} ${formatMoney(t.amount, cur)}`) : ['Everyone is settled up.']),
      '',
      'Calculated offline with Splitly.',
    ].join('\n');

  const saveCustom = async () => {
    if (!custom) return;
    const amount = parseAmount(custom.amount, getCurrency(cur).decimals);
    if (!custom.from || !custom.to) return setError('Choose who paid and who received.');
    if (custom.from === custom.to) return setError('Choose two different people.');
    if (amount === null || amount <= 0) return setError('Enter an amount greater than zero.');
    await recordSettlement(db, id, custom.from, custom.to, amount);
    setCustom(null);
    await reload();
  };

  return (
    <Screen>
      <SectionHeader title="Suggested payments" />
      <Card>
        {plan.length === 0 ? (
          <AppText tone="muted">Nothing to settle. Everyone's even.</AppText>
        ) : (
          plan.map((t, i) => (
            <View key={`${t.from}-${t.to}`}>
              {i ? <Divider /> : null}
              <View style={{ paddingVertical: 12, gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Avatar participant={byId.get(t.from)} size={34} />
                  <AppText style={{ flex: 1 }}>
                    <AppText weight="700">{name(t.from)}</AppText> pays <AppText weight="700">{name(t.to)}</AppText>
                  </AppText>
                  <AppText variant="subheading">{formatMoney(t.amount, cur)}</AppText>
                </View>
                <Button
                  title="Mark as paid"
                  size="sm"
                  variant="secondary"
                  icon="checkmark"
                  onPress={async () => {
                    await recordSettlement(db, id, t.from, t.to, t.amount);
                    await reload();
                  }}
                />
              </View>
            </View>
          ))
        )}
      </Card>
      <Button title="Share summary as text" icon="share-outline" variant="ghost" onPress={() => void Share.share({ message: summaryText() })} />
      <Button
        title="Record a different payment"
        icon="create-outline"
        variant="ghost"
        disabled={participants.length < 2}
        onPress={() => {
          setError(undefined);
          setCustom({ from: null, to: null, amount: '' });
        }}
      />
      <LocalOnlyNote text="Marking a payment as paid only updates balances on this device. No money is moved." />

      <SectionHeader title="Payment history" />
      <Card>
        {settlements.length === 0 ? (
          <AppText tone="muted">No payments recorded yet.</AppText>
        ) : (
          settlements.map((s, i) => (
            <View key={s.id}>
              {i ? <Divider /> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText variant="label">
                    {name(s.fromParticipantId)} → {name(s.toParticipantId)} · {formatMoney(s.amount, cur)}
                  </AppText>
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    <Badge label={s.isPaid ? 'Paid' : 'Not counted'} tone={s.isPaid ? 'success' : 'muted'} />
                    <AppText variant="caption" tone="subtle">
                      {formatDateTime(s.createdAt)}
                    </AppText>
                  </View>
                </View>
                <IconButton
                  icon={s.isPaid ? 'arrow-undo-outline' : 'checkmark-circle-outline'}
                  accessibilityLabel={s.isPaid ? 'Mark as unpaid' : 'Mark as paid'}
                  onPress={async () => {
                    await setSettlementPaid(db, s.id, !s.isPaid);
                    await reload();
                  }}
                />
                <IconButton
                  icon="trash-outline"
                  accessibilityLabel="Delete payment"
                  onPress={async () => {
                    if (await confirmDestructive('Delete payment?', 'Balances will be recalculated without it.')) {
                      await deleteSettlement(db, s.id);
                      await reload();
                    }
                  }}
                />
              </View>
            </View>
          ))
        )}
      </Card>

      <Sheet visible={!!custom} onClose={() => setCustom(null)} title="Record payment">
        {custom ? (
          <View style={{ padding: 16, gap: 12 }}>
            <SelectField label="Paid by" value={custom.from} onChange={(from) => setCustom({ ...custom, from })} options={participants.map((p) => ({ value: p.id, label: p.name }))} />
            <SelectField label="Paid to" value={custom.to} onChange={(to) => setCustom({ ...custom, to })} options={participants.map((p) => ({ value: p.id, label: p.name }))} />
            <TextField label="Amount" value={custom.amount} onChangeText={(amount) => setCustom({ ...custom, amount })} keyboardType="decimal-pad" prefix={getCurrency(cur).symbol} error={error} />
            <Button title="Save payment" onPress={() => void saveCustom().catch((e) => notify('Could not save', String(e)))} />
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}
