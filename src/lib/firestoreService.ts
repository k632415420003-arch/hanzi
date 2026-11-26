import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  FIELD_LIMITS,
  type ExampleWord,
  type HanziCharacter,
  type HandwritingEvaluation,
  type ManualCharacterPayload,
  type UserWorkspace,
  type WritingAttempt,
} from '../types';

export const DEFAULT_WORKSPACE_ID = 'default';

export function getCharacterDocId(word: string): string {
  const trimmed = word.trim();
  const codePoints = Array.from(trimmed)
    .map((ch) => ch.codePointAt(0))
    .filter((cp): cp is number => cp !== undefined)
    .map((cp) => `u${cp.toString(16)}`);

  if (codePoints.length === 0) {
    throw new Error('Ký tự Hán không hợp lệ.');
  }
  return codePoints.join('_').slice(0, 128);
}

function clampText(value: string, maxLength: number, fallback = ''): string {
  const trimmed = value.trim().slice(0, maxLength);
  return trimmed.length > 0 ? trimmed : fallback;
}

function sanitizeExamples(examples: ExampleWord[]): ExampleWord[] {
  return examples
    .slice(0, FIELD_LIMITS.MAX_EXAMPLES)
    .map((ex) => ({
      word: ex.word.trim().slice(0, FIELD_LIMITS.EXAMPLE_WORD_MAX),
      pinyin: ex.pinyin.trim().slice(0, FIELD_LIMITS.EXAMPLE_PINYIN_MAX),
      meaning: ex.meaning.trim().slice(0, FIELD_LIMITS.EXAMPLE_MEANING_MAX),
    }))
    .filter((ex) => ex.word.length > 0 && ex.pinyin.length > 0 && ex.meaning.length > 0);
}

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) {
    return ts.toMillis();
  }
  return Date.now();
}

export async function ensureWorkspace(workspaceId = DEFAULT_WORKSPACE_ID): Promise<void> {
  const path = `workspaces/${workspaceId}`;
  const ref = doc(db, 'workspaces', workspaceId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        workspaceId,
        reviewSessionCount: 0,
        showPinyinDefault: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeWorkspace(
  workspaceId: string,
  onData: (workspace: UserWorkspace) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `workspaces/${workspaceId}`;
  const ref = doc(db, 'workspaces', workspaceId);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        onData({
          workspaceId: String(data.workspaceId || workspaceId),
          reviewSessionCount: Number(data.reviewSessionCount ?? 0),
          showPinyinDefault: Boolean(data.showPinyinDefault ?? false),
        });
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeCharacters(
  workspaceId: string,
  onData: (characters: HanziCharacter[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `workspaces/${workspaceId}/characters`;
  const q = query(
    collection(db, 'workspaces', workspaceId, 'characters'),
    where('workspaceId', '==', workspaceId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: HanziCharacter[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          workspaceId: String(data.workspaceId || workspaceId),
          character: String(data.character || ''),
          pinyin: String(data.pinyin || ''),
          meaning: String(data.meaning || ''),
          radical: String(data.radical || ''),
          structure: String(data.structure || ''),
          componentExplanation: String(data.componentExplanation || ''),
          mnemonic: String(data.mnemonic || ''),
          examples: Array.isArray(data.examples) ? (data.examples as ExampleWord[]) : [],
          mastered: Boolean(data.mastered),
          lastReviewSession: typeof data.lastReviewSession === 'number' ? data.lastReviewSession : -1,
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeWritingHistory(
  workspaceId: string,
  onData: (attempts: WritingAttempt[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `workspaces/${workspaceId}/writingHistory`;
  const q = query(
    collection(db, 'workspaces', workspaceId, 'writingHistory'),
    where('workspaceId', '==', workspaceId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: WritingAttempt[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          workspaceId: String(data.workspaceId || workspaceId),
          characterId: String(data.characterId || ''),
          character: String(data.character || ''),
          recognizedCharacter: String(data.recognizedCharacter || ''),
          isCorrect: Boolean(data.isCorrect),
          isUnclear: Boolean(data.isUnclear),
          structureFeedback: String(data.structureFeedback || ''),
          comment: String(data.comment || ''),
          suggestion: String(data.suggestion || ''),
          createdAtMs: toMillis(data.createdAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createCharacterCard(
  workspaceId: string,
  item: ManualCharacterPayload
): Promise<void> {
  const cleanChar = item.character.trim().slice(0, FIELD_LIMITS.CHARACTER_MAX);
  const charId = getCharacterDocId(cleanChar);
  const path = `workspaces/${workspaceId}/characters/${charId}`;
  const ref = doc(db, 'workspaces', workspaceId, 'characters', charId);
  try {
    await setDoc(ref, {
      workspaceId,
      character: cleanChar,
      pinyin: clampText(item.pinyin, FIELD_LIMITS.PINYIN_MAX, '—'),
      meaning: clampText(item.meaning, FIELD_LIMITS.MEANING_MAX, 'Chưa có nghĩa'),
      radical: item.radical.trim().slice(0, FIELD_LIMITS.RADICAL_MAX),
      structure: item.structure.trim().slice(0, FIELD_LIMITS.STRUCTURE_MAX),
      componentExplanation: item.componentExplanation.trim().slice(0, FIELD_LIMITS.COMPONENT_MAX),
      mnemonic: item.mnemonic.trim().slice(0, FIELD_LIMITS.MNEMONIC_MAX),
      examples: sanitizeExamples(item.examples),
      mastered: false,
      lastReviewSession: -1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCharacterContent(
  workspaceId: string,
  characterId: string,
  updates: {
    pinyin: string;
    meaning: string;
    radical: string;
    structure: string;
    componentExplanation: string;
    mnemonic: string;
    examples: ExampleWord[];
  }
): Promise<void> {
  const path = `workspaces/${workspaceId}/characters/${characterId}`;
  const ref = doc(db, 'workspaces', workspaceId, 'characters', characterId);
  try {
    await updateDoc(ref, {
      pinyin: clampText(updates.pinyin, FIELD_LIMITS.PINYIN_MAX, '—'),
      meaning: clampText(updates.meaning, FIELD_LIMITS.MEANING_MAX, 'Chưa có nghĩa'),
      radical: updates.radical.trim().slice(0, FIELD_LIMITS.RADICAL_MAX),
      structure: updates.structure.trim().slice(0, FIELD_LIMITS.STRUCTURE_MAX),
      componentExplanation: updates.componentExplanation.trim().slice(0, FIELD_LIMITS.COMPONENT_MAX),
      mnemonic: updates.mnemonic.trim().slice(0, FIELD_LIMITS.MNEMONIC_MAX),
      examples: sanitizeExamples(updates.examples),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleCharacterMastered(
  workspaceId: string,
  characterId: string,
  mastered: boolean
): Promise<void> {
  const path = `workspaces/${workspaceId}/characters/${characterId}`;
  const ref = doc(db, 'workspaces', workspaceId, 'characters', characterId);
  try {
    await updateDoc(ref, {
      mastered,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCharacter(
  workspaceId: string,
  characterId: string
): Promise<void> {
  const path = `workspaces/${workspaceId}/characters/${characterId}`;
  const ref = doc(db, 'workspaces', workspaceId, 'characters', characterId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function incrementReviewSession(workspaceId: string): Promise<number> {
  const path = `workspaces/${workspaceId}`;
  const ref = doc(db, 'workspaces', workspaceId);
  try {
    const newCount = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        tx.set(ref, {
          workspaceId,
          reviewSessionCount: 0,
          showPinyinDefault: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return 0;
      }
      const current = Number(snap.data().reviewSessionCount ?? 0);
      const next = current + 1;
      tx.update(ref, {
        reviewSessionCount: next,
        updatedAt: serverTimestamp(),
      });
      return next;
    });
    return newCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateShowPinyinDefault(
  workspaceId: string,
  showPinyinDefault: boolean
): Promise<void> {
  const path = `workspaces/${workspaceId}`;
  const ref = doc(db, 'workspaces', workspaceId);
  try {
    await updateDoc(ref, {
      showPinyinDefault,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markCharacterReviewed(
  workspaceId: string,
  characterId: string,
  sessionNumber: number
): Promise<void> {
  const path = `workspaces/${workspaceId}/characters/${characterId}`;
  const ref = doc(db, 'workspaces', workspaceId, 'characters', characterId);
  try {
    await updateDoc(ref, {
      lastReviewSession: sessionNumber,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveWritingAttempt(
  workspaceId: string,
  characterId: string,
  character: string,
  evaluation: HandwritingEvaluation
): Promise<void> {
  const attemptId = `w_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `workspaces/${workspaceId}/writingHistory/${attemptId}`;
  const ref = doc(db, 'workspaces', workspaceId, 'writingHistory', attemptId);
  try {
    await setDoc(ref, {
      workspaceId,
      characterId: characterId.slice(0, 128),
      character: character.slice(0, FIELD_LIMITS.CHARACTER_MAX),
      recognizedCharacter: clampText(evaluation.recognizedCharacter, 40, 'Không rõ'),
      isCorrect: Boolean(evaluation.isCorrect),
      isUnclear: Boolean(evaluation.isUnclear),
      structureFeedback: clampText(evaluation.structureFeedback, 300, 'Chưa rõ nét'),
      comment: clampText(evaluation.comment, 600, 'Chưa có nhận xét.'),
      suggestion: clampText(evaluation.suggestion, 600, 'Hãy viết lại rõ ràng hơn.'),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
