import type { Character, CharacterState } from '@runedex/contracts';
import { useEffect, useState } from 'react';
import {
  subscribeToCharacter,
  subscribeToCharacterState,
  subscribeToSelectedCharacterId,
} from '@/services/characterService';
import { useAuthStore } from '@/store/authStore';

export type SelectedCharacterResult =
  | { status: 'loading' }
  | { status: 'empty' }
  | { status: 'error' }
  | {
      status: 'ready';
      character: Character;
      state: CharacterState | null;
      fromCache: boolean;
    };

/** A value tagged with the subscription it came from, so results for an old key are ignored. */
interface Keyed<T> {
  key: string;
  value: T;
  fromCache: boolean;
}

function current<T>(entry: Keyed<T> | null, key: string | null): Keyed<T> | null {
  return entry && entry.key === key ? entry : null;
}

/** Live view of the signed-in user's selected character. Subscribes to that character only. */
export function useSelectedCharacter(): SelectedCharacterResult {
  const uid = useAuthStore((store) => store.user?.uid ?? null);
  const [selected, setSelected] = useState<Keyed<string | null> | null>(null);
  const [character, setCharacter] = useState<Keyed<Character | null> | null>(null);
  const [state, setState] = useState<Keyed<CharacterState | null> | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) return undefined;
    return subscribeToSelectedCharacterId(
      uid,
      ({ data, fromCache }) => setSelected({ key: uid, value: data, fromCache }),
      () => setFailedKey(uid),
    );
  }, [uid]);

  const selectedId = current(selected, uid)?.value;
  const characterKey = uid && selectedId ? `${uid}/${selectedId}` : null;

  useEffect(() => {
    if (!uid || !selectedId || !characterKey) return undefined;
    const onError = () => setFailedKey(characterKey);
    const unsubscribeCharacter = subscribeToCharacter(
      uid,
      selectedId,
      ({ data, fromCache }) => setCharacter({ key: characterKey, value: data, fromCache }),
      onError,
    );
    const unsubscribeState = subscribeToCharacterState(
      uid,
      selectedId,
      ({ data, fromCache }) => setState({ key: characterKey, value: data, fromCache }),
      onError,
    );
    return () => {
      unsubscribeCharacter();
      unsubscribeState();
    };
  }, [uid, selectedId, characterKey]);

  if (failedKey !== null && (failedKey === uid || failedKey === characterKey)) {
    return { status: 'error' };
  }
  if (selectedId === undefined) return { status: 'loading' };
  if (selectedId === null) return { status: 'empty' };

  const characterEntry = current(character, characterKey);
  const stateEntry = current(state, characterKey);
  if (!characterEntry || !stateEntry) return { status: 'loading' };
  if (!characterEntry.value) return { status: 'empty' };
  return {
    status: 'ready',
    character: characterEntry.value,
    state: stateEntry.value,
    fromCache: characterEntry.fromCache || stateEntry.fromCache,
  };
}
