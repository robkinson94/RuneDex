import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { useNow } from '@/hooks/useNow';
import { useItemReference } from '@/hooks/useItemReference';
import { useSelectedCharacter } from '@/hooks/useSelectedCharacter';
import { confirmReportedRsn, importHiscores } from '@/services/characterService';
import { useReferenceStore } from '@/store/referenceStore';
import { errorCode, messageForError } from '@/utils/errorMessages';
import { AddCharacterForm } from './AddCharacterForm';
import type { AddCharacterValues } from './addCharacterSchema';
import { CharacterDetails } from './CharacterDetails';
import { CharacterSkeleton } from './CharacterSkeleton';

export function CharacterScreen() {
  useItemReference();
  const result = useSelectedCharacter();
  const itemsById = useReferenceStore((state) => state.itemsById);
  const now = useNow(15_000);
  const [addError, setAddError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [needsRename, setNeedsRename] = useState(false);
  const [confirmingRsn, setConfirmingRsn] = useState(false);
  const [confirmRsnError, setConfirmRsnError] = useState<string | null>(null);

  const addCharacter = async (values: AddCharacterValues) => {
    setAddError(null);
    try {
      await importHiscores(values);
    } catch (error) {
      setAddError(messageForError(error));
    }
  };

  const refresh = async (rsnOverride?: string) => {
    if (result.status !== 'ready') return;
    const { character } = result;
    setRefreshing(true);
    setRefreshError(null);
    try {
      await importHiscores({
        rsn: rsnOverride?.trim() || character.rsn,
        accountType: character.accountType,
        characterId: character.id,
      });
      setNeedsRename(false);
    } catch (error) {
      setRefreshError(messageForError(error));
      if (errorCode(error) === 'PLAYER_NOT_FOUND') setNeedsRename(true);
    } finally {
      setRefreshing(false);
    }
  };

  const confirmRsn = async (rsn: string) => {
    if (result.status !== 'ready') return;
    setConfirmingRsn(true);
    setConfirmRsnError(null);
    try {
      // The character listener picks up the new name; nothing else to update here.
      await confirmReportedRsn({ characterId: result.character.id, rsn });
    } catch (error) {
      setConfirmRsnError(messageForError(error));
    } finally {
      setConfirmingRsn(false);
    }
  };

  return (
    <Screen title="Character">
      {result.status === 'loading' ? <CharacterSkeleton /> : null}
      {result.status === 'error' ? (
        <EmptyState
          title="Could not load your character"
          message="Check your connection and try again. Your data is safe."
        />
      ) : null}
      {result.status === 'empty' ? (
        <KeyboardAvoidingView
          style={styles.fill}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView keyboardShouldPersistTaps="handled">
            <AddCharacterForm onSubmit={addCharacter} errorMessage={addError} />
          </ScrollView>
        </KeyboardAvoidingView>
      ) : null}
      {result.status === 'ready' ? (
        <KeyboardAvoidingView
          style={styles.fill}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <CharacterDetails
            character={result.character}
            state={result.state}
            fromCache={result.fromCache}
            now={now}
            refreshing={refreshing}
            refreshError={refreshError}
            needsRename={needsRename}
            onRefresh={() => void refresh()}
            itemsById={itemsById}
            onRename={(rsn) => void refresh(rsn)}
            confirmingRsn={confirmingRsn}
            confirmRsnError={confirmRsnError}
            onConfirmReportedRsn={(rsn) => void confirmRsn(rsn)}
          />
        </KeyboardAvoidingView>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
