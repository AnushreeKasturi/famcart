import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, Stack, router } from 'expo-router';
import { useMe } from '@/context/AuthContext';
import { useCircles } from '@/context/CircleContext';
import { CircleHome } from '@/components/CircleHome';
import { Avatar, Button, ErrorText, Loading, styles } from '@/components/ui';
import { colors, radius, space } from '@/theme';

export default function Home() {
  const { profile } = useMe();
  const { current, loading, error } = useCircles();

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerTitleAlign: 'center',
          headerTitle: () =>
            current ? (
              <Pressable
                onPress={() => router.push('/circles')}
                accessibilityRole="button"
                accessibilityLabel={`${current.name}, switch circle`}
                hitSlop={8}
                style={({ pressed }) => [s.switcher, pressed && { opacity: 0.8 }]}
              >
                <Text style={s.switcherText} numberOfLines={1}>
                  {current.name}
                </Text>
                <Text style={s.chevron}>▼</Text>
              </Pressable>
            ) : (
              <Text style={s.title}>FamCart</Text>
            ),
          headerRight: () => (
            <Link href="/profile" asChild>
              <Pressable accessibilityLabel="Your profile" hitSlop={8} style={{ marginRight: space.sm }}>
                <Avatar emoji={profile.emoji} color={profile.color} size={34} />
              </Pressable>
            </Link>
          ),
        }}
      />
      {loading ? (
        <Loading />
      ) : current ? (
        // Keyed so switching circles never shows the previous circle's lists.
        <CircleHome key={current.id} circle={current} />
      ) : (
        <ScrollView contentContainerStyle={s.empty}>
          <Text style={{ fontSize: 64 }}>👨‍👩‍👧‍👦</Text>
          <Text style={[styles.h1, { textAlign: 'center' }]}>Hi {profile.name} 👋</Text>
          <Text style={[styles.muted, { textAlign: 'center', marginBottom: space.md }]}>
            Circles are private groups that share a cart. Start one for your family or flatmates, or join
            theirs with an invite code.
          </Text>
          <ErrorText>{error}</ErrorText>
          <Button title="Create a circle" onPress={() => router.push('/new-circle')} style={s.wide} />
          <Button title="Join with a code" variant="secondary" onPress={() => router.push('/join')} style={s.wide} />
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  switcher: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    maxWidth: 220,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingVertical: space.sm,
    paddingHorizontal: space.lg,
  },
  switcherText: { flexShrink: 1, fontSize: 16, fontWeight: '700', color: colors.text },
  chevron: { fontSize: 10, color: colors.primary },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  empty: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md },
  wide: { alignSelf: 'stretch' },
});
