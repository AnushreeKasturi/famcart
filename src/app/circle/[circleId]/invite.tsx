import { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useMe } from '@/context/AuthContext';
import { useCircle } from '@/lib/db';
import { tapFeedback } from '@/lib/confirm';
import { Button, Loading, styles } from '@/components/ui';
import { colors, radius, space } from '@/theme';

export default function Invite() {
  const { circleId } = useLocalSearchParams<{ circleId: string }>();
  const { uid } = useMe();
  const circle = useCircle(circleId);
  const [copied, setCopied] = useState(false);

  if (circle.loading) return <Loading />;
  const c = circle.data;
  if (!c || !c.memberIds.includes(uid)) {
    return (
      <View style={[styles.center, { padding: space.xl, gap: space.md }]}>
        <Text style={styles.muted}>This circle doesn't exist any more, or you're no longer a member.</Text>
        <Button title="Back home" onPress={() => router.dismissTo('/')} />
      </View>
    );
  }
  const { name, inviteCode } = c;

  async function copyCode() {
    await Clipboard.setStringAsync(inviteCode);
    tapFeedback();
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function shareCode() {
    Share.share({
      message: `Join our "${name}" circle on FamCart! Open the app, tap "Join with a code" and enter: ${inviteCode}`,
    }).catch(() => copyCode()); // Some browsers can't share, so copy instead.
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={s.content}>
      <Text style={{ fontSize: 56 }}>💌</Text>
      <Text style={[styles.h1, { textAlign: 'center' }]}>Invite people to {name}</Text>
      <Text style={[styles.muted, { textAlign: 'center' }]}>
        Send them this code. Once they join, you'll all see and tick off the same lists.
      </Text>
      <Pressable onPress={copyCode} accessibilityRole="button" accessibilityLabel="Copy invite code" style={s.codeBox}>
        <Text style={s.code}>{inviteCode}</Text>
        <Text style={styles.muted}>{copied ? 'Copied!' : 'Tap to copy'}</Text>
      </Pressable>
      <Button title="Share code" onPress={shareCode} style={s.wide} />
      <Button title="Done" variant="ghost" onPress={() => router.dismissTo('/')} style={s.wide} />
      <Text style={[styles.muted, { textAlign: 'center' }]}>
        Anyone with the code can join, so only share it with people you trust.
      </Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { padding: space.xl, gap: space.lg, alignItems: 'center' },
  codeBox: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: space.xs,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    padding: space.xl,
  },
  code: { fontSize: 36, fontWeight: '800', letterSpacing: 8, color: colors.text },
  wide: { alignSelf: 'stretch' },
});
