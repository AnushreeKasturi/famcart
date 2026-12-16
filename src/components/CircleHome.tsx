import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useMe } from '@/context/AuthContext';
import { createList, useLists, useProfiles } from '@/lib/db';
import type { Circle } from '@/lib/types';
import { Avatar, Button, Card, ErrorText, Input, SectionTitle, styles } from '@/components/ui';
import { colors, space } from '@/theme';

/** A circle's people and lists; the main content of the home screen. */
export function CircleHome({ circle }: { circle: Circle }) {
  const { uid } = useMe();
  const lists = useLists(circle.id);
  const profiles = useProfiles(circle.memberIds);
  const [newList, setNewList] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function addList() {
    if (!newList.trim()) return;
    setError(null);
    try {
      await createList(circle.id, uid, newList);
      setNewList('');
      setAdding(false);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const openMembers = () => router.push(`/circle/${circle.id}/members`);
  const openInvite = () => router.push(`/circle/${circle.id}/invite`);
  // You first, then everyone else.
  const memberIds = [uid, ...circle.memberIds.filter((id) => id !== uid)];

  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg }} keyboardShouldPersistTaps="handled">
      <View style={{ gap: space.sm }}>
        <View style={s.sectionHeader}>
          <SectionTitle>In this circle</SectionTitle>
          <Pressable onPress={openMembers} accessibilityRole="button" hitSlop={8}>
            <Text style={s.link}>Manage</Text>
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md }}>
          {memberIds.map((id) => (
            <Pressable key={id} onPress={openMembers} style={s.person}>
              <Avatar emoji={profiles.data[id]?.emoji} color={profiles.data[id]?.color} size={56} />
              <Text style={s.personName} numberOfLines={1}>
                {id === uid ? 'You' : (profiles.data[id]?.name ?? '…')}
              </Text>
            </Pressable>
          ))}
          <Pressable onPress={openInvite} accessibilityRole="button" accessibilityLabel="Invite someone" style={s.person}>
            <View style={s.add}>
              <Text style={s.plus}>+</Text>
            </View>
            <Text style={[s.personName, { color: colors.primary }]}>Invite</Text>
          </Pressable>
        </ScrollView>
      </View>

      {circle.memberIds.length === 1 ? (
        <Card style={s.nudge}>
          <Text style={[styles.label, { color: colors.primaryDark }]}>It's just you so far</Text>
          <Text style={styles.muted}>Invite the people you want to share this cart with.</Text>
          <Button title="Invite people" onPress={openInvite} />
        </Card>
      ) : null}

      <View style={{ gap: space.sm }}>
        <SectionTitle>Shared lists</SectionTitle>
        {lists.data.map((l) => (
          <Pressable
            key={l.id}
            onPress={() => router.push(`/circle/${circle.id}/list/${l.id}`)}
            style={({ pressed }) => pressed && { opacity: 0.85 }}
          >
            <Card style={s.row}>
              <Text style={{ fontSize: 22 }}>📝</Text>
              <Text style={s.rowTitle}>{l.name}</Text>
              <Text style={{ fontSize: 24, color: colors.muted }}>›</Text>
            </Card>
          </Pressable>
        ))}
        {!lists.loading && !lists.error && lists.data.length === 0 ? (
          <Text style={styles.muted}>No lists yet.</Text>
        ) : null}
        <ErrorText>{lists.error ?? error}</ErrorText>
        {adding ? (
          <View style={{ gap: space.sm }}>
            <Input
              value={newList}
              onChangeText={setNewList}
              placeholder="List name, e.g. Party, Medicines"
              autoFocus
              maxLength={40}
              onSubmitEditing={addList}
            />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button title="Cancel" variant="secondary" onPress={() => setAdding(false)} style={{ flex: 1 }} />
              <Button title="Add list" onPress={addList} style={{ flex: 1 }} disabled={!newList.trim()} />
            </View>
          </View>
        ) : (
          <Button title="+ New list" variant="ghost" onPress={() => setAdding(true)} />
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  link: { fontSize: 14, fontWeight: '600', color: colors.primary },
  person: { width: 64, alignItems: 'center', gap: space.xs },
  personName: { fontSize: 13, fontWeight: '600', color: colors.text },
  add: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plus: { fontSize: 26, lineHeight: 30, color: colors.primary },
  nudge: { gap: space.sm, backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rowTitle: { flex: 1, fontSize: 17, fontWeight: '600', color: colors.text },
});
