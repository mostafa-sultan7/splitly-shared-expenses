import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { AppText, Button, Card, Divider, EmptyState, LoadingView, Screen, SectionHeader } from '@/components/ui';
import { useGroupData } from '@/hooks/useGroupData';
import { formatMoney } from '@/lib/money';
import { useTheme } from '@/theme/ThemeProvider';

export default function Balances() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { data, loading } = useGroupData(id);
  if (loading || !data) return <LoadingView />;
  const { balances, byId, plan, group } = data;
  const cur = group.currency;

  return (
    <Screen>
      <SectionHeader title="Each person" />
      {balances.length === 0 ? (
        <EmptyState icon="people-outline" title="No people yet" />
      ) : (
        <Card>
          {balances.map((b, i) => {
            const p = byId.get(b.participantId);
            return (
              <View key={b.participantId}>
                {i ? <Divider /> : null}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }} accessible accessibilityLabel={`${p?.name}: paid ${formatMoney(b.paid, cur)}, fair share ${formatMoney(b.share, cur)}, ${b.net >= 0 ? 'is owed' : 'owes'} ${formatMoney(Math.abs(b.net), cur)}`}>
                  <Avatar participant={p} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="subheading">{p?.name ?? 'Unknown'}</AppText>
                    <AppText variant="caption" tone="muted">
                      Paid {formatMoney(b.paid, cur)} · fair share {formatMoney(b.share, cur)}
                    </AppText>
                    {b.sent || b.received ? (
                      <AppText variant="caption" tone="subtle">
                        Settled: sent {formatMoney(b.sent, cur)} · received {formatMoney(b.received, cur)}
                      </AppText>
                    ) : null}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <AppText variant="subheading" tone={b.net > 0 ? 'success' : b.net < 0 ? 'danger' : 'muted'}>
                      {b.net === 0 ? 'Settled' : formatMoney(Math.abs(b.net), cur)}
                    </AppText>
                    {b.net !== 0 ? (
                      <AppText variant="caption" tone="muted">
                        {b.net > 0 ? 'is owed' : 'owes'}
                      </AppText>
                    ) : null}
                  </View>
                </View>
              </View>
            );
          })}
        </Card>
      )}

      <SectionHeader title="Who owes whom" />
      <Card>
        {plan.length === 0 ? (
          <AppText tone="muted">Everyone is settled up. 🎉</AppText>
        ) : (
          plan.map((t, i) => (
            <View key={`${t.from}-${t.to}`}>
              {i ? <Divider /> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 }} accessible accessibilityLabel={`${byId.get(t.from)?.name} pays ${byId.get(t.to)?.name} ${formatMoney(t.amount, cur)}`}>
                <Avatar participant={byId.get(t.from)} size={34} />
                <AppText variant="label" style={{ flexShrink: 1 }} numberOfLines={1}>
                  {byId.get(t.from)?.name}
                </AppText>
                <Ionicons name="arrow-forward" size={16} color={colors.textMuted} />
                <Avatar participant={byId.get(t.to)} size={34} />
                <AppText variant="label" style={{ flex: 1 }} numberOfLines={1}>
                  {byId.get(t.to)?.name}
                </AppText>
                <AppText variant="subheading">{formatMoney(t.amount, cur)}</AppText>
              </View>
            </View>
          ))
        )}
      </Card>
      <AppText variant="caption" tone="muted">
        The plan keeps payments to a minimum: never more than one fewer than the number of people with a balance. Amounts are exact, and any leftover cents from rounding were assigned when each expense was split.
      </AppText>
      {plan.length ? <Button title="Settle up" icon="checkmark-done" onPress={() => router.push({ pathname: '/group/settle', params: { id } })} /> : null}
    </Screen>
  );
}
