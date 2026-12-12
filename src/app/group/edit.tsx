import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { AppText, Button, Card, IconButton, IconPicker, LoadingView, Screen, SectionHeader, SelectField, TextField, Chip, ChipRow } from '@/components/ui';
import { GROUP_ICONS } from '@/constants/icons';
import { deleteGroup, getGroup, saveGroup } from '@/db/repositories';
import { useDefaultCurrency } from '@/hooks/useSettings';
import { confirmDestructive, notify } from '@/lib/confirm';
import { CURRENCIES, getCurrency } from '@/lib/money';
import { SWATCHES } from '@/theme/tokens';
import type { GroupWithStats } from '@/types/models';

const SUGGESTED = ['Apartment', 'Trip', 'Dinner', 'Friends'];

export default function EditGroup() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [defaultCurrency] = useDefaultCurrency();
  const [existing, setExisting] = useState<GroupWithStats | null>(null);
  const [loaded, setLoaded] = useState(!id);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<(typeof GROUP_ICONS)[number]>('people');
  const [currency, setCurrency] = useState<string | null>(null);
  const [people, setPeople] = useState<string[]>([]);
  const [personText, setPersonText] = useState('');
  const [errors, setErrors] = useState<{ name?: string; people?: string; person?: string }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    getGroup(db, id).then((g) => {
      if (g) {
        setExisting(g);
        setName(g.name);
        setIcon(g.icon as (typeof GROUP_ICONS)[number]);
        setCurrency(g.currency);
      }
      setLoaded(true);
    });
  }, [db, id]);

  const cur = currency ?? defaultCurrency;

  const addPerson = () => {
    const n = personText.trim();
    if (!n) return;
    if (n.length > 30) return setErrors((e) => ({ ...e, person: 'Names must be 30 characters or fewer.' }));
    if (people.some((p) => p.toLowerCase() === n.toLowerCase())) return setErrors((e) => ({ ...e, person: 'That name is already in the list.' }));
    setPeople([...people, n]);
    setPersonText('');
    setErrors((e) => ({ ...e, person: undefined, people: undefined }));
  };

  const onSave = async () => {
    const e: typeof errors = {};
    if (!name.trim()) e.name = 'Give the group a name.';
    else if (name.trim().length > 40) e.name = 'Keep the name under 40 characters.';
    const pending = personText.trim();
    const finalPeople = pending && !people.some((p) => p.toLowerCase() === pending.toLowerCase()) ? [...people, pending] : people;
    if (!id && finalPeople.length < 2) e.people = 'Add at least two people.';
    setErrors(e);
    if (Object.keys(e).length) return;
    if (existing && existing.expenseCount > 0 && getCurrency(existing.currency).decimals !== getCurrency(cur).decimals) {
      notify('Currency can’t be changed', 'This group has expenses and the new currency uses a different number of decimal places.');
      return;
    }
    setSaving(true);
    try {
      const gid = await saveGroup(
        db,
        { id, name, currency: cur, icon },
        id ? [] : finalPeople.map((p, i) => ({ name: p, avatar: '', color: SWATCHES[(i * 5) % SWATCHES.length]! })),
      );
      if (id) router.back();
      else router.replace({ pathname: '/group/[id]', params: { id: gid } });
    } catch (err) {
      notify('Could not save', err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) return <LoadingView />;

  return (
    <>
      <Stack.Screen options={{ title: id ? 'Edit group' : 'New group' }} />
      <Screen bottomInset footer={<Button title={id ? 'Save' : 'Create group'} size="lg" onPress={onSave} loading={saving} />}>
        <TextField label="Group name" value={name} onChangeText={setName} placeholder="e.g. Lisbon trip" error={errors.name} maxLength={40} autoFocus={!id} />
        {!id ? (
          <ChipRow>
            {SUGGESTED.map((s) => (
              <Chip key={s} label={s} selected={name === s} onPress={() => setName(s)} />
            ))}
          </ChipRow>
        ) : null}
        <IconPicker value={icon} onChange={(i) => setIcon(i as (typeof GROUP_ICONS)[number])} icons={GROUP_ICONS} />
        <SelectField label="Currency" value={cur} searchable onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}`, description: c.symbol }))} />
        {!id ? (
          <View style={{ gap: 8 }}>
            <SectionHeader title="People" />
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
              <TextField
                containerStyle={{ flex: 1 }}
                value={personText}
                onChangeText={(t) => {
                  setPersonText(t);
                  setErrors((e) => ({ ...e, person: undefined }));
                }}
                placeholder="Name"
                onSubmitEditing={addPerson}
                returnKeyType="done"
                blurOnSubmit={false}
                error={errors.person ?? errors.people}
                accessibilityLabel="Person's name"
              />
              <Button title="Add" onPress={addPerson} style={{ minHeight: 50 }} />
            </View>
            {people.length ? (
              <Card>
                {people.map((p, i) => (
                  <View key={p} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 }}>
                    <Avatar participant={{ name: p, avatar: '', color: SWATCHES[(i * 5) % SWATCHES.length]! }} size={34} />
                    <AppText style={{ flex: 1 }}>{p}</AppText>
                    <IconButton icon="close" accessibilityLabel={`Remove ${p}`} onPress={() => setPeople(people.filter((x) => x !== p))} />
                  </View>
                ))}
              </Card>
            ) : (
              <AppText variant="caption" tone="muted">
                Add everyone who shares costs, including yourself. You can add more later.
              </AppText>
            )}
          </View>
        ) : (
          <Button
            title="Delete group"
            variant="danger"
            icon="trash-outline"
            onPress={async () => {
              if (await confirmDestructive('Delete group?', 'All people, expenses and payments in this group will be removed from this device.')) {
                await deleteGroup(db, id);
                router.dismissAll();
              }
            }}
          />
        )}
      </Screen>
    </>
  );
}
