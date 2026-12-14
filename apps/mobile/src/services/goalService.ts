import {
  FIRESTORE_SCHEMA_VERSION,
  goalSchema,
  skillGoalInputSchema,
  type Goal,
  type GoalStatus,
  type SkillGoalInput,
} from '@runedex/contracts';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { firebase } from './firebase';

function goalsCollection(uid: string, characterId: string) {
  return collection(firebase().db, 'users', uid, 'characters', characterId, 'goals');
}

export function subscribeToGoals(
  uid: string,
  characterId: string,
  onNext: (goals: Goal[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    query(goalsCollection(uid, characterId), orderBy('createdAt', 'asc')),
    (snapshot) => {
      try {
        onNext(
          snapshot.docs.map((goal) => {
            const data = goal.data();
            return goalSchema.parse({
              id: goal.id,
              targetType: data.targetType,
              skill: data.skill,
              targetLevel: data.targetLevel,
              status: data.status,
              // Pending server timestamps are null until the write is acknowledged.
              createdAt:
                data.createdAt instanceof Timestamp ? data.createdAt.toDate().toISOString() : null,
            });
          }),
        );
      } catch (error) {
        onError(error instanceof Error ? error : new Error('Invalid goal data'));
      }
    },
    onError,
  );
}

/** Firestore rules validate the same shape server-side (firebase/firestore.rules). */
export async function addSkillGoal(
  uid: string,
  characterId: string,
  input: SkillGoalInput,
): Promise<void> {
  const goal = skillGoalInputSchema.parse(input);
  await addDoc(goalsCollection(uid, characterId), {
    ...goal,
    status: 'active',
    createdAt: serverTimestamp(),
    schemaVersion: FIRESTORE_SCHEMA_VERSION,
  });
}

export async function setGoalStatus(
  uid: string,
  characterId: string,
  goalId: string,
  status: GoalStatus,
): Promise<void> {
  await updateDoc(doc(goalsCollection(uid, characterId), goalId), { status });
}

export async function deleteGoal(uid: string, characterId: string, goalId: string): Promise<void> {
  await deleteDoc(doc(goalsCollection(uid, characterId), goalId));
}
