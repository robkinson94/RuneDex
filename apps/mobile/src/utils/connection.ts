import { SYNC_STALE_AFTER_MS, type CharacterState } from '@runedex/contracts';

export type SyncConnection = 'online' | 'stale' | 'offline';

/**
 * Online only while heartbeats are recent; otherwise stale. Never shows last-known data as live.
 */
export function describeConnection(state: CharacterState, now: Date): SyncConnection | null {
  if (state.source !== 'runelite' || !state.lastHeartbeatAt) return null;
  if (state.connectionStatus === 'offline') return 'offline';
  const age = now.getTime() - new Date(state.lastHeartbeatAt).getTime();
  return age > SYNC_STALE_AFTER_MS ? 'stale' : 'online';
}
