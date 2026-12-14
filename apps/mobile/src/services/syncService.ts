import {
  createPairingCodeResponseSchema,
  deviceSchema,
  type CreatePairingCodeRequest,
  type CreatePairingCodeResponse,
  type Device,
  type RevokeDeviceRequest,
} from '@runedex/contracts';
import { collection, onSnapshot, orderBy, query, Timestamp } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { firebase } from './firebase';

function toIso(value: unknown): string | null {
  return value instanceof Timestamp ? value.toDate().toISOString() : null;
}

export async function createPairingCode(characterId: string): Promise<CreatePairingCodeResponse> {
  const callable = httpsCallable<CreatePairingCodeRequest, unknown>(
    firebase().functions,
    'createPairingCode',
  );
  const result = await callable({ characterId });
  return createPairingCodeResponseSchema.parse(result.data);
}

export async function revokeDevice(deviceId: string): Promise<void> {
  const callable = httpsCallable<RevokeDeviceRequest, unknown>(
    firebase().functions,
    'revokeDevice',
  );
  await callable({ deviceId });
}

export function subscribeToDevices(
  uid: string,
  onNext: (devices: Device[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    query(collection(firebase().db, 'users', uid, 'devices'), orderBy('createdAt', 'desc')),
    (snapshot) => {
      try {
        onNext(
          snapshot.docs.map((doc) => {
            const data = doc.data();
            return deviceSchema.parse({
              id: doc.id,
              label: data.label,
              characterId: data.characterId,
              lastSeenAt: toIso(data.lastSeenAt),
              revokedAt: toIso(data.revokedAt),
            });
          }),
        );
      } catch (error) {
        onError(error instanceof Error ? error : new Error('Invalid device data'));
      }
    },
    onError,
  );
}
