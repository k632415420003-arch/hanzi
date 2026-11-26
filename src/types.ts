export type NavSection = 'home' | 'library' | 'writing' | 'review';

export type CharacterFilter = 'all' | 'learning' | 'mastered';

export type ReviewMode = 'write' | 'recall';

export interface ExampleWord {
  word: string;
  pinyin: string;
  meaning: string;
}

export interface HanziCharacter {
  id: string;
  workspaceId: string;
  character: string;
  pinyin: string;
  meaning: string;
  radical: string;
  structure: string;
  componentExplanation: string;
  mnemonic: string;
  examples: ExampleWord[];
  mastered: boolean;
  lastReviewSession: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UserWorkspace {
  workspaceId: string;
  reviewSessionCount: number;
  showPinyinDefault: boolean;
}

export interface HandwritingEvaluation {
  recognizedCharacter: string;
  isUnclear: boolean;
  isCorrect: boolean;
  structureFeedback: string;
  comment: string;
  suggestion: string;
}

export interface WritingAttempt extends HandwritingEvaluation {
  id: string;
  workspaceId: string;
  characterId: string;
  character: string;
  createdAtMs: number;
}

export interface ManualCharacterPayload {
  character: string;
  pinyin: string;
  meaning: string;
  radical: string;
  structure: string;
  componentExplanation: string;
  mnemonic: string;
  examples: ExampleWord[];
}

// Validation constants synchronized with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  CHARACTER_MAX: 20,
  PINYIN_MAX: 120,
  MEANING_MAX: 240,
  RADICAL_MAX: 120,
  STRUCTURE_MAX: 120,
  COMPONENT_MAX: 1000,
  MNEMONIC_MAX: 1000,
  EXAMPLE_WORD_MAX: 40,
  EXAMPLE_PINYIN_MAX: 120,
  EXAMPLE_MEANING_MAX: 160,
  MAX_EXAMPLES: 3,
} as const;
