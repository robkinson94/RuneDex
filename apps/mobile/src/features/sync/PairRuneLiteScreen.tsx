import type { CreatePairingCodeResponse } from '@runedex/contracts';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { useDevices } from '@/hooks/useDevices';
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

interface PairingStep {
  title: string;
  detail: string;
}

/** Uses RuneLite's own labels so each step matches what the player sees. */
const PAIRING_STEPS: readonly PairingStep[] = [
  {
    title: 'Open Configuration',
    detail: 'Click the wrench icon in RuneLite’s right-hand sidebar.',
  },
  {
    title: 'Find “RuneDex Sync”',
    detail:
      'Type RuneDex in the search box, then click the cog next to RuneDex Sync to open its settings. Leave the plugin’s on/off switch on.',
  },
  {
    title: 'Choose what to share',
    detail:
      'Under Share, tick Inventory, Equipment, Skills and, if you like, Bank. Nothing is shared unless you tick it.',
  },
  {
    title: 'Enter the code',
    detail: 'Type the code above into Pairing code.',
  },
  {
    title: 'Turn on “Sync with RuneDex”',
    detail:
      'RuneLite will warn that this sends your IP address to a third-party server. Accept it to continue.',
  },
  {
    title: 'Log in to the game',
    detail: 'Pairing finishes when you log in. This screen will say Paired a few seconds later.',
  },
];

/** Shows a single-use code to type into the RuneDex RuneLite plugin (SPEC §8 pairing). */
export function PairRuneLiteScreen() {
  const theme = useTheme();
  const { colours } = theme;
  const router = useRouter();
  const now = useNow(1_000);
  const result = useSelectedCharacter();
  const devices = useDevices();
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
  // Stage one of pairing: RuneLite redeemed the code (a device exists) but has not synced yet.
  const codeAccepted =
    devices.status === 'ready' &&
    devices.devices.some(
      (device) =>
        device.characterId === result.character.id &&
        !device.revokedAt &&
        device.lastSeenAt === null,
    );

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

        {codeAccepted ? (
          <Banner
            tone="info"
            message="Code accepted by RuneLite. Now log in to the game to finish pairing."
          />
        ) : null}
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
          {PAIRING_STEPS.map((step, index) => (
            <View key={step.title} style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
              <Text style={[theme.typography.body, { color: colours.accent, fontWeight: '700' }]}>
                {index + 1}
              </Text>
              <View style={{ flexShrink: 1, gap: theme.spacing.xxs }}>
                <Text
                  style={[theme.typography.body, { color: colours.textPrimary, fontWeight: '600' }]}
                >
                  {step.title}
                </Text>
                <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
                  {step.detail}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}
