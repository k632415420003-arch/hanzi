import type { HandwritingEvaluation } from '../types';

export function extractIndividualHanzi(word: string): string[] {
  return word.match(/[\u4e00-\u9fff]/g) ?? [];
}

export async function evaluateHandwritingViaAI(
  imageBase64: string,
  targetCharacter: string
): Promise<HandwritingEvaluation> {
  const response = await fetch('/api/handwriting/evaluate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageBase64, targetCharacter }),
  });

  const data = (await response.json().catch(() => ({}))) as Partial<HandwritingEvaluation> & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || 'Không thể kiểm tra chữ viết tay lúc này.');
  }

  return {
    recognizedCharacter: data.recognizedCharacter || 'Không rõ',
    isUnclear: Boolean(data.isUnclear),
    isCorrect: Boolean(data.isCorrect),
    structureFeedback: data.structureFeedback || 'Chưa rõ nét',
    comment: data.comment || '',
    suggestion: data.suggestion || '',
  };
}
