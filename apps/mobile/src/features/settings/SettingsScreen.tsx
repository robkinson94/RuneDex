import type { Device } from '@runedex/contracts';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { useDevices } from '@/hooks/useDevices';
import { useNow } from '@/hooks/useNow';
import { signOut } from '@/services/authService';
import { revokeDevice } from '@/services/syncService';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';
import { messageForError } from '@/utils/errorMessages';
import { describeFreshness } from '@/utils/freshness';

interface DeviceRowProps {
  device: Device;
  now: Date;
  revoking: boolean;
  onRevoke: (deviceId: string) => void;
}

function DeviceRow({ device, now, revoking, onRevoke }: DeviceRowProps) {
  const theme = useTheme();
  const lastSeen = device.lastSeenAt
    ? describeFreshness(device.lastSeenAt, now, Infinity).label.replace('Updated', 'Last seen')
    : 'Not used yet';
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: theme.spacing.sm,
        padding: theme.spacing.sm,
        borderRadius: theme.radius.md,
        backgroundColor: theme.colours.surface,
      }}
    >
      <View style={{ flexShrink: 1 }}>
        <Text style={[theme.typography.body, { color: theme.colours.textPrimary }]}>
          {device.label}
        </Text>
        <Text style={[theme.typography.caption, { color: theme.colours.textSecondary }]}>
          {lastSeen}
        </Text>
      </View>
      <Button
        variant="ghost"
        label="Disconnect"
        accessibilityHint="Stops this RuneLite client from syncing"
        loading={revoking}
        onPress={() => onRevoke(device.id)}
      />
    </View>
  );
}

export function SettingsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const now = useNow(60_000);
  const email = useAuthStore((state) => state.user?.email ?? null);
  const devices = useDevices();
  const [error, setError] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const onSignOut = async () => {
    setError(null);
    try {
      await signOut();
    } catch (caught) {
      setError(messageForError(caught));
    }
  };

  const onRevoke = async (deviceId: string) => {
    setError(null);
    setRevokingId(deviceId);
    try {
      await revokeDevice(deviceId);
    } catch (caught) {
      setError(messageForError(caught));
    } finally {
      setRevokingId(null);
    }
  };

  const activeDevices =
    devices.status === 'ready' ? devices.devices.filter((device) => !device.revokedAt) : [];

  return (
    <Screen
      title="Settings"
      action={<Button variant="ghost" label="Done" onPress={() => router.back()} />}
    >
      <ScrollView
        contentContainerStyle={{ gap: theme.spacing.lg, paddingBottom: theme.spacing.xl }}
      >
        <View style={{ gap: theme.spacing.xxs }}>
          <Text style={[theme.typography.caption, { color: theme.colours.textSecondary }]}>
            Signed in as
          </Text>
          <Text style={[theme.typography.body, { color: theme.colours.textPrimary }]}>
            {email ?? 'Unknown account'}
          </Text>
        </View>

        <View style={{ gap: theme.spacing.xs }}>
          <Text
            accessibilityRole="header"
            style={[theme.typography.subtitle, { color: theme.colours.textPrimary }]}
          >
            RuneLite devices
          </Text>
          {devices.status === 'loading' ? (
            <Text style={[theme.typography.caption, { color: theme.colours.textSecondary }]}>
              Loading…
            </Text>
          ) : null}
          {devices.status === 'error' ? (
            <Banner tone="danger" message="Could not load your devices." />
          ) : null}
          {devices.status === 'ready' && activeDevices.length === 0 ? (
            <Text style={[theme.typography.caption, { color: theme.colours.textSecondary }]}>
              No RuneLite clients are paired. Pair one from the Character tab.
            </Text>
          ) : null}
          {activeDevices.map((device) => (
            <DeviceRow
              key={device.id}
              device={device}
              now={now}
              revoking={revokingId === device.id}
              onRevoke={(id) => void onRevoke(id)}
            />
          ))}
        </View>

        {error ? <Banner tone="danger" message={error} /> : null}
        <Button
          variant="secondary"
          label="Credits & licences"
          onPress={() => router.push('/credits')}
        />
        <Button variant="secondary" label="Sign out" onPress={onSignOut} />
        <Text style={[theme.typography.caption, { color: theme.colours.textSecondary }]}>
          RuneDex is an independent fan project and is not affiliated with, endorsed by or sponsored
          by Jagex Ltd, RuneLite or the Old School RuneScape Wiki. Old School RuneScape is a
          trademark of Jagex Ltd.
        </Text>
      </ScrollView>
    </Screen>
  );
}
