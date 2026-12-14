import type { Device } from '@runedex/contracts';
import { useEffect, useState } from 'react';
import { subscribeToDevices } from '@/services/syncService';
import { useAuthStore } from '@/store/authStore';

export type DevicesResult =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; devices: Device[] };

interface KeyedDevices {
  uid: string;
  devices: Device[] | null;
}

export function useDevices(): DevicesResult {
  const uid = useAuthStore((store) => store.user?.uid ?? null);
  const [result, setResult] = useState<KeyedDevices | null>(null);

  useEffect(() => {
    if (!uid) return undefined;
    return subscribeToDevices(
      uid,
      (devices) => setResult({ uid, devices }),
      () => setResult({ uid, devices: null }),
    );
  }, [uid]);

  if (!result || result.uid !== uid) return { status: 'loading' };
  if (result.devices === null) return { status: 'error' };
  return { status: 'ready', devices: result.devices };
}
