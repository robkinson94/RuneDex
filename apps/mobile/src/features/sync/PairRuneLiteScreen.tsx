import type { CreatePairingCodeResponse } from '@runedex/contracts';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { useNow } from '@/hooks/useNow';
import { useSelectedCharacter } from '@/hooks/useSelectedCharacter';
import { createPairingCode } from '@/services/syncService';
import { useTheme } from '@/theme';
import { messageForError } from '@/utils/errorMessages';

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

/** Shows a single-use code to type into the RuneDex RuneLite plugin (SPEC §8 pairing). */
export function PairRuneLiteScreen() {
  const theme = useTheme();
  const { colours } = theme;
  const router = useRouter();
  const now = useNow(1_000);
  const result = useSelectedCharacter();
  const characterId = result.status === 'ready' ? result.character.id : null;
  const isPaired = result.status === 'ready' && result.character.ownershipStatus === 'paired';
  const [pairing, setPairing] = useState<CreatePairingCodeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const requestCode = useCallback(async () => {
    if (!characterId) return;
    setLoading(true);
    setError(null);
    try {
      setPairing(await createPairingCode(characterId));
    } catch (caught) {
      setError(messageForError(caught));
    } finally {
      setLoading(false);
    }
  }, [characterId]);

  // Request a first code automatically; state changes only when the request settles.
  useEffect(() => {
    if (!characterId || isPaired) return undefined;
    let cancelled = false;
    createPairingCode(characterId)
      .then((response) => {
        if (!cancelled) setPairing(response);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(messageForError(caught));
      });
    return () => {
      cancelled = true;
    };
  }, [characterId, isPaired]);

  const back = <Button variant="ghost" label="Done" onPress={() => router.back()} />;

  if (result.status !== 'ready') {
    return (
      <Screen title="Pair RuneLite" action={back}>
        <EmptyState
          title="Add a character first"
          message="Pairing links RuneLite to one of your characters."
        />
      </Screen>
    );
  }

  if (isPaired) {
    return (
      <Screen title="Pair RuneLite" action={back}>
        <EmptyState
          title="Paired"
          message={`RuneLite is now linked to ${result.character.rsn}. Your inventory and equipment will appear on the Character tab.`}
        />
      </Screen>
    );
  }

  const remaining = pairing ? new Date(pairing.expiresAt).getTime() - now.getTime() : 0;
  const expired = pairing !== null && remaining <= 0;

  return (
    <Screen title="Pair RuneLite" action={back}>
      <ScrollView
        contentContainerStyle={{ gap: theme.spacing.lg, paddingBottom: theme.spacing.xl }}
      >
        <Text style={[theme.typography.body, { color: colours.textSecondary }]}>
          Link the RuneDex plugin in RuneLite to {result.character.rsn}. RuneDex never asks for your
          RuneScape or Jagex password.
        </Text>

        <View
          accessible
          accessibilityLabel={
            pairing && !expired
              ? `Pairing code ${pairing.code.split('').join(' ')}. Expires in ${formatCountdown(remaining)}`
              : 'No active pairing code'
          }
          style={{
            alignItems: 'center',
            gap: theme.spacing.xs,
            padding: theme.spacing.lg,
            borderRadius: theme.radius.lg,
            backgroundColor: colours.surface,
            borderWidth: 1,
            borderColor: expired ? colours.border : colours.accentMuted,
          }}
        >
          <Text
            selectable
            style={[
              theme.typography.display,
              {
                color: expired || !pairing ? colours.textSecondary : colours.accent,
                letterSpacing: 4,
              },
            ]}
          >
            {pairing ? `${pairing.code.slice(0, 4)} ${pairing.code.slice(4)}` : '•••• ••••'}
          </Text>
          <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
            {pairing
              ? expired
                ? 'Code expired'
                : `Expires in ${formatCountdown(remaining)}`
              : 'Creating a code…'}
          </Text>
        </View>

        {error ? <Banner tone="danger" message={error} /> : null}
        {expired || error ? (
          <Button label="Get a new code" onPress={requestCode} loading={loading} />
        ) : null}

        <View style={{ gap: theme.spacing.xs }}>
          <Text
            accessibilityRole="header"
            style={[theme.typography.subtitle, { color: colours.textPrimary }]}
          >
            In RuneLite
          </Text>
          {[
            'Open the RuneDex plugin settings.',
            'Choose what to share: inventory, equipment, skills and bank are each opt-in.',
            'Enter this code and turn on syncing.',
            'Log in to the game. This screen updates when pairing completes.',
          ].map((step, index) => (
            <Text key={step} style={[theme.typography.body, { color: colours.textSecondary }]}>
              {index + 1}. {step}
            </Text>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}
