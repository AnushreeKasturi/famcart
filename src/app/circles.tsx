import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useCircles } from '@/context/CircleContext';
import { useProfiles } from '@/lib/db';
import { Avatar, Button, Card, ErrorText, styles } from '@/components/ui';
import { colors, space } from '@/theme';

/** Circle switcher, opened from the circle name at the top of the home screen. */
export default function Circles() {
  const { circles, current, error, selectCircle } = useCircles();
  const profiles = useProfiles([...new Set(circles.flatMap((c) => c.memberIds))]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ padding: space.lg, gap: space.md }}>
      <ErrorText>{error}</ErrorText>
      {circles.map((c) => {
        const selected = c.id === current?.id;
        const shown = c.memberIds.slice(0, 5);
        const extra = c.memberIds.length - shown.length;
        return (
          <Pressable
            key={c.id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => {
              selectCircle(c.id);
              router.dismissTo('/');
            }}
            style={({ pressed }) => pressed && { opacity: 0.85 }}
          >
            <Card style={[s.card, selected && s.selected]}>
              <View style={{ flex: 1, gap: space.sm }}>
                <Text style={s.name}>{c.name}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  {shown.map((id, i) => (
                    <View key={id} style={{ marginLeft: i === 0 ? 0 : -8 }}>
                      <Avatar emoji={profiles.data[id]?.emoji} color={profiles.data[id]?.color} size={30} />
                    </View>
                  ))}
                  <Text style={[styles.muted, { marginLeft: space.sm }]}>
                    {extra > 0 ? `+${extra} · ` : ''}
                    {c.memberIds.length} {c.memberIds.length === 1 ? 'member' : 'members'}
                  </Text>
                </View>
              </View>
              {selected ? <Text style={s.tick}>✓</Text> : null}
            </Card>
          </Pressable>
        );
      })}
      <View style={{ gap: space.sm, marginTop: space.sm }}>
        <Button title="+ Create a circle" onPress={() => router.push('/new-circle')} />
        <Button title="Join with a code" variant="secondary" onPress={() => router.push('/join')} />
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center' },
  selected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  name: { fontSize: 18, fontWeight: '700', color: colors.text },
  tick: { fontSize: 22, fontWeight: '800', color: colors.primary },
});
