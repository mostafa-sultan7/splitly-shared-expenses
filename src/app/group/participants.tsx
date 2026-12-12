import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { AppText, Button, Card, ColorPicker, Divider, EmptyState, Fab, ListRow, LoadingView, Screen, Sheet, TextField } from '@/components/ui';
import { AVATAR_EMOJIS } from '@/constants/icons';
import { deleteParticipant, saveParticipant } from '@/db/repositories';
import { useGroupData } from '@/hooks/useGroupData';
import { confirmDestructive, notify } from '@/lib/confirm';
import { formatMoney } from '@/lib/money';
import { useTheme } from '@/theme/ThemeProvider';
import { SWATCHES } from '@/theme/tokens';
import type { Participant } from '@/types/models';

export default function Participants() {
  const db = useSQLiteContext();
  const { colors, radius, spacing } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, reload } = useGroupData(id);
  const [editing, setEditing] = useState<Partial<Participant> | null>(null);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  if (loading || !data) return <LoadingView />;

  const open = (p?: Participant) => {
    setError(undefined);
    setEditing(p ?? { name: '', avatar: '', color: SWATCHES[(data.participants.length * 5) % SWATCHES.length] });
  };

  const save = async () => {
    if (!editing) return;
    const name = (editing.name ?? '').trim();
    if (!name) return setError('Enter a name.');
    if (name.length > 30) return setError('Names must be 30 characters or fewer.');
    setSaving(true);
    try {
      await saveParticipant(db, { id: editing.id, groupId: id, name, avatar: editing.avatar ?? '', color: editing.color ?? SWATCHES[0] });
      setEditing(null);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!editing?.id) return;
    if (!(await confirmDestructive('Remove person?', `${editing.name} will be removed from this group.`, 'Remove'))) return;
    try {
      await deleteParticipant(db, editing.id);
      setEditing(null);
      await reload();
    } catch (e) {
      notify('Can’t remove yet', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen contentStyle={{ paddingBottom: 110 }}>
        <AppText tone="muted">People are entered by hand and only exist on this device. There are no invitations.</AppText>
        {data.participants.length === 0 ? (
          <EmptyState icon="person-add-outline" title="No one here yet" actionLabel="Add person" onAction={() => open()} />
        ) : (
          <Card>
            {data.participants.map((p, i) => {
              const b = data.balances.find((x) => x.participantId === p.id);
              return (
                <View key={p.id}>
                  {i ? <Divider /> : null}
                  <ListRow
                    title={p.name}
                    subtitle={b ? `Paid ${formatMoney(b.paid, data.group.currency)} · share ${formatMoney(b.share, data.group.currency)}` : undefined}
                    leading={<Avatar participant={p} />}
                    chevron
                    onPress={() => open(p)}
                  />
                </View>
              );
            })}
          </Card>
        )}
      </Screen>
      <Fab accessibilityLabel="Add person" icon="person-add" onPress={() => open()} />

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit person' : 'Add person'}>
        {editing ? (
          <View style={{ padding: spacing.lg, gap: spacing.md }}>
            <View style={{ alignItems: 'center' }}>
              <Avatar participant={{ name: editing.name || '?', avatar: editing.avatar ?? '', color: editing.color ?? SWATCHES[0] }} size={64} />
            </View>
            <TextField label="Name" value={editing.name ?? ''} onChangeText={(name) => setEditing({ ...editing, name })} error={error} maxLength={30} autoFocus={!editing.id} />
            <AppText variant="label" tone="muted">
              Avatar (optional)
            </AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {AVATAR_EMOJIS.map((e) => (
                <Pressable
                  key={e || 'none'}
                  onPress={() => setEditing({ ...editing, avatar: e })}
                  accessibilityRole="button"
                  accessibilityLabel={e ? `Avatar ${e}` : 'Initials'}
                  accessibilityState={{ selected: (editing.avatar ?? '') === e }}
                  style={{ width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: (editing.avatar ?? '') === e ? colors.primarySoft : colors.surfaceAlt }}
                >
                  <AppText style={{ fontSize: e ? 22 : 13 }} weight="700">
                    {e || 'Aa'}
                  </AppText>
                </Pressable>
              ))}
            </View>
            <ColorPicker value={editing.color ?? SWATCHES[0]} onChange={(color) => setEditing({ ...editing, color })} />
            <Button title="Save" onPress={save} loading={saving} />
            {editing.id ? <Button title="Remove from group" variant="danger" onPress={remove} /> : null}
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}
