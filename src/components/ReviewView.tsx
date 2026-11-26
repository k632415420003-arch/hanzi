import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  HelpCircle,
  Loader2,
  PenTool,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import { evaluateHandwritingViaAI } from '../lib/api';
import {
  incrementReviewSession,
  markCharacterReviewed,
  saveWritingAttempt,
  updateShowPinyinDefault,
} from '../lib/firestoreService';
import type { HanziCharacter, HandwritingEvaluation, ReviewMode, UserWorkspace } from '../types';
import { HandwritingCanvas, type HandwritingCanvasHandle } from './HandwritingCanvas';

interface ReviewViewProps {
  userId: string;
  workspace: UserWorkspace;
  characters: HanziCharacter[];
  onGoToLibrary: () => void;
}

export function isEligibleForSession(character: HanziCharacter): boolean {
  return !character.mastered;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function ReviewView({
  userId,
  workspace,
  characters,
  onGoToLibrary,
}: ReviewViewProps) {
  const [mode, setMode] = useState<ReviewMode>('write');
  const [showPinyin, setShowPinyin] = useState<boolean>(workspace.showPinyinDefault);
  const [starting, setStarting] = useState(false);

  // Active review session state
  const [activeSessionNumber, setActiveSessionNumber] = useState<number | null>(null);
  const [queue, setQueue] = useState<HanziCharacter[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sessionCompleted, setSessionCompleted] = useState(false);
  const [noEligibleMessage, setNoEligibleMessage] = useState<string | null>(null);

  // Mode A (write) state
  const canvasRef = useRef<HandwritingCanvasHandle | null>(null);
  const [hasInk, setHasInk] = useState(false);
  const [revealedWriteAnswer, setRevealedWriteAnswer] = useState(false);
  const [checkingWrite, setCheckingWrite] = useState(false);
  const [writeEval, setWriteEval] = useState<HandwritingEvaluation | null>(null);
  const [writeError, setWriteError] = useState<string | null>(null);

  // Mode B (recall meaning) state
  const [revealedMeaning, setRevealedMeaning] = useState(false);

  const nextPreviewSession = workspace.reviewSessionCount + 1;

  const eligiblePreviewCount = useMemo(
    () => characters.filter((c) => isEligibleForSession(c)).length,
    [characters]
  );

  const handleTogglePinyin = async () => {
    const nextValue = !showPinyin;
    setShowPinyin(nextValue);
    try {
      await updateShowPinyinDefault(userId, nextValue);
    } catch {
      // Keep local toggle responsive even if preference sync fails
    }
  };

  const resetQuestionState = () => {
    setHasInk(false);
    setRevealedWriteAnswer(false);
    setWriteEval(null);
    setWriteError(null);
    setRevealedMeaning(false);
    canvasRef.current?.clear();
  };

  const handleStartReview = async () => {
    if (starting) return;
    setStarting(true);
    setNoEligibleMessage(null);

    try {
      const eligible = characters.filter((c) => isEligibleForSession(c));

      if (eligible.length === 0) {
        setActiveSessionNumber(null);
        setQueue([]);
        setNoEligibleMessage(
          characters.length === 0
            ? 'Kho Hán tự hiện chưa có thẻ nào để ôn tập.'
            : 'Tất cả thẻ trong Kho Hán tự đều đã được đánh dấu Đã thuộc. Bạn có thể bỏ đánh dấu trong Kho Hán tự để ôn tập lại.'
        );
        return;
      }

      const newSession = await incrementReviewSession(userId);
      const shuffled = shuffleArray(eligible);
      setActiveSessionNumber(newSession);
      setQueue(shuffled);
      setCurrentIndex(0);
      setSessionCompleted(false);
      resetQuestionState();

      await markCharacterReviewed(userId, shuffled[0].id, newSession);
    } catch (err) {
      setNoEligibleMessage(
        err instanceof Error ? err.message : 'Không thể bắt đầu phiên ôn tập.'
      );
    } finally {
      setStarting(false);
    }
  };

  const handleNextQuestion = async () => {
    const nextIdx = currentIndex + 1;
    if (nextIdx >= queue.length) {
      setSessionCompleted(true);
      return;
    }

    setCurrentIndex(nextIdx);
    resetQuestionState();

    if (activeSessionNumber !== null) {
      try {
        await markCharacterReviewed(userId, queue[nextIdx].id, activeSessionNumber);
      } catch {
        // Non-blocking fallback if offline momentarily
      }
    }
  };

  const handleRevealSelfCheck = () => {
    setRevealedWriteAnswer(true);
    setWriteError(null);
  };

  const handleCheckWithAI = async () => {
    if (checkingWrite || !queue[currentIndex]) return;
    const png = canvasRef.current?.exportCleanPng();
    if (!png) {
      setWriteError('Hãy viết chữ Hán vào khung trước khi nhờ AI nhận xét.');
      return;
    }
    setWriteError(null);
    setCheckingWrite(true);
    try {
      const target = queue[currentIndex];
      const result = await evaluateHandwritingViaAI(png, target.character);
      setWriteEval(result);
      await saveWritingAttempt(userId, target.id, target.character, result);
    } catch (err) {
      setWriteError(err instanceof Error ? err.message : 'Không thể kiểm tra chữ viết.');
    } finally {
      setCheckingWrite(false);
    }
  };

  const handleExitSession = () => {
    setActiveSessionNumber(null);
    setQueue([]);
    setSessionCompleted(false);
    resetQuestionState();
  };

  // --- Completed State ---
  if (activeSessionNumber !== null && sessionCompleted) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <div className="bg-white border border-[#E5E1D8] rounded-3xl p-8 md:p-10 text-center space-y-5">
          <CheckCircle2 className="w-10 h-10 text-[#4B6353] mx-auto" />
          <div className="space-y-2">
            <h2 className="font-editorial text-2xl font-semibold text-[#1F201E]">
              Hoàn thành phiên ôn tập #{activeSessionNumber}
            </h2>
            <p className="text-sm text-[#5E5E59] leading-relaxed">
              Bạn đã ôn xong {queue.length} thẻ trong phiên này.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExitSession}
            className="min-h-[48px] px-6 py-3 rounded-xl bg-[#5F7A68] hover:bg-[#4B6353] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Quay lại màn hình Ôn tập</span>
          </button>
        </div>
      </div>
    );
  }

  // --- Active Quiz State ---
  if (activeSessionNumber !== null && queue.length > 0) {
    const current = queue[currentIndex];

    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleExitSession}
            className="min-h-[44px] px-3 py-2 -ml-3 rounded-xl text-sm font-medium text-[#5E5E59] hover:text-[#1F201E] hover:bg-[#F2EFE8] transition-colors cursor-pointer"
          >
            Kết thúc phiên
          </button>

          <div className="text-sm text-[#5E5E59] tabular-nums">
            Phiên #{activeSessionNumber}
            <span aria-hidden="true" className="mx-2 text-[#C8C3B8]">·</span>
            Câu {currentIndex + 1} / {queue.length}
          </div>
        </div>

        {mode === 'write' ? (
          <div className="space-y-6">
            {/* Prompt Card: Vietnamese meaning (+ optional Pinyin) */}
            <div className="bg-white border border-[#E5E1D8] rounded-3xl p-6 md:p-8 text-center space-y-2">
              <div className="text-xs font-medium text-[#5E5E59]">
                Nhớ lại và viết chữ Hán cho nghĩa sau:
              </div>
              <div className="font-editorial text-2xl md:text-3xl font-semibold text-[#1F201E]">
                {current.meaning}
              </div>
              {current.character.length > 1 && (
                <div className="text-xs text-[#8A8A83] tabular-nums">
                  Từ ghép gồm {current.character.length} chữ Hán
                </div>
              )}
              {showPinyin && (
                <div className="text-lg font-medium text-[#4B6353] pt-1">{current.pinyin}</div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,420px)_1fr] gap-6 items-start justify-center">
              <div className="w-full max-w-[420px] mx-auto space-y-4">
                <HandwritingCanvas
                  ref={canvasRef}
                  onStrokeChange={setHasInk}
                  disabled={checkingWrite}
                />

                {!revealedWriteAnswer && (
                  <button
                    type="button"
                    onClick={handleRevealSelfCheck}
                    className="w-full min-h-[52px] px-6 py-3 rounded-xl bg-[#5F7A68] hover:bg-[#4B6353] text-white font-medium text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                    <span>Kiểm tra đáp án</span>
                  </button>
                )}
              </div>

              <div className="space-y-4">
                {writeError && (
                  <div className="p-4 rounded-2xl bg-[#FDF2F2] border border-[#F3D2D2] text-sm text-[#9B2C2C]">
                    {writeError}
                  </div>
                )}

                {revealedWriteAnswer ? (
                  <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-5">
                    <div className="space-y-2 pb-4 border-b border-[#EAE7E0]">
                      <div className="text-xs font-medium text-[#5E5E59]">
                        Đáp án chữ Hán để tự đối chiếu
                      </div>
                      <div
                        className={`font-hanzi text-[#1F201E] leading-tight select-none ${
                          current.character.length === 1
                            ? 'text-7xl'
                            : current.character.length === 2
                            ? 'text-6xl'
                            : 'text-4xl'
                        }`}
                      >
                        {current.character}
                      </div>
                      <div className="text-base font-medium text-[#4B6353]">{current.pinyin}</div>
                      <div className="text-sm text-[#1F201E]">{current.meaning}</div>
                    </div>

                    {(current.radical || current.structure || current.componentExplanation) && (
                      <div className="space-y-2 text-sm text-[#5E5E59]">
                        {(current.radical || current.structure) && (
                          <div>{[current.radical, current.structure].filter(Boolean).join(' · ')}</div>
                        )}
                        {current.componentExplanation && (
                          <p className="text-[#1F201E] leading-relaxed">
                            {current.componentExplanation}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Optional AI feedback if the user also wants AI check */}
                    {writeEval ? (
                      <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#EAE7E0] space-y-2 text-sm">
                        <div className="flex items-center gap-2 font-medium">
                          {writeEval.isUnclear ? (
                            <span className="text-[#9A6B21] flex items-center gap-1.5">
                              <HelpCircle className="w-4 h-4" />
                              Chưa rõ nét
                            </span>
                          ) : writeEval.isCorrect ? (
                            <span className="text-[#4B6353] flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4" />
                              AI nhận diện: Chính xác
                            </span>
                          ) : (
                            <span className="text-[#9B2C2C] flex items-center gap-1.5">
                              <XCircle className="w-4 h-4" />
                              AI nhận diện: {writeEval.recognizedCharacter}
                            </span>
                          )}
                        </div>
                        <p className="text-[#5E5E59]">{writeEval.comment}</p>
                        <p className="text-[#5E5E59]">{writeEval.suggestion}</p>
                      </div>
                    ) : (
                      hasInk && (
                        <button
                          type="button"
                          onClick={handleCheckWithAI}
                          disabled={checkingWrite}
                          className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] hover:bg-[#F0ECE3] text-sm font-medium text-[#1F201E] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          {checkingWrite ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Đang nhờ AI nhận xét...</span>
                            </>
                          ) : (
                            <>
                              <Send className="w-4 h-4" />
                              <span>Nhờ AI nhận xét nét viết</span>
                            </>
                          )}
                        </button>
                      )
                    )}

                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-[#1F201E] hover:bg-[#333532] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>{currentIndex + 1 >= queue.length ? 'Hoàn thành' : 'Câu tiếp theo'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-4">
                    <p className="text-sm text-[#5E5E59] leading-relaxed">
                      Hãy viết chữ Hán vào khung vuông bên cạnh, sau đó nhấn “Kiểm tra đáp án” để hiện chữ mẫu ngay bên cạnh và tự đối chiếu.
                    </p>
                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E5E1D8] hover:bg-[#FAF9F6] text-sm font-medium text-[#5E5E59] cursor-pointer"
                    >
                      Bỏ qua thẻ này
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Mode B: Show Chinese character -> recall Vietnamese meaning */
          <div className="space-y-6">
            <div className="bg-white border border-[#E5E1D8] rounded-3xl p-8 md:p-12 text-center space-y-6">
              <div className="text-xs font-medium text-[#5E5E59]">
                Nhớ lại nghĩa tiếng Việt của thẻ sau:
              </div>

              <div
                className={`font-hanzi text-[#1F201E] leading-tight select-none break-words max-w-full ${
                  current.character.length === 1
                    ? 'text-8xl md:text-9xl'
                    : current.character.length === 2
                    ? 'text-7xl md:text-8xl'
                    : current.character.length <= 4
                    ? 'text-5xl md:text-7xl'
                    : 'text-4xl md:text-5xl'
                }`}
              >
                {current.character}
              </div>

              {showPinyin && !revealedMeaning && (
                <div className="text-xl font-medium text-[#4B6353]">{current.pinyin}</div>
              )}

              {revealedMeaning && (
                <div className="pt-6 border-t border-[#EAE7E0] text-left space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                    <div className="text-2xl font-semibold text-[#1F201E]">{current.meaning}</div>
                    <div className="text-lg font-medium text-[#4B6353]">{current.pinyin}</div>
                  </div>
                  {(current.radical || current.structure) && (
                    <div className="text-sm text-[#5E5E59]">
                      {[current.radical, current.structure].filter(Boolean).join(' · ')}
                    </div>
                  )}
                  {current.componentExplanation && (
                    <p className="text-sm text-[#1F201E] leading-relaxed">
                      {current.componentExplanation}
                    </p>
                  )}
                  {current.mnemonic && (
                    <p className="text-sm text-[#5E5E59] leading-relaxed">
                      Mẹo ghi nhớ: {current.mnemonic}
                    </p>
                  )}
                </div>
              )}
            </div>

            {!revealedMeaning ? (
              <button
                type="button"
                onClick={() => setRevealedMeaning(true)}
                className="w-full min-h-[56px] px-6 py-3.5 rounded-2xl bg-[#5F7A68] hover:bg-[#4B6353] text-white font-medium text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Eye className="w-5 h-5" />
                <span>Xem đáp án</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNextQuestion}
                className="w-full min-h-[56px] px-6 py-3.5 rounded-2xl bg-[#1F201E] hover:bg-[#333532] text-white font-medium text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>{currentIndex + 1 >= queue.length ? 'Hoàn thành phiên ôn tập' : 'Câu tiếp theo'}</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  // --- Setup Screen ---
  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <header className="space-y-1.5">
        <h1 className="font-editorial text-3xl font-semibold text-[#1F201E] tracking-tight">
          Ôn tập
        </h1>
        <p className="text-sm text-[#5E5E59]">
          Ôn tập ngẫu nhiên các thẻ chưa thuộc từ Kho Hán tự của bạn.
        </p>
      </header>

      {/* Session status summary */}
      <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-sm text-[#5E5E59]">
            Số phiên đã thực hiện:{' '}
            <span className="font-semibold text-[#1F201E] tabular-nums">
              {workspace.reviewSessionCount}
            </span>
          </div>
          <div className="text-sm text-[#5E5E59]">
            Số thẻ sẵn sàng ôn tập:{' '}
            <span className="font-semibold text-[#4B6353] tabular-nums">
              {eligiblePreviewCount}
            </span>
          </div>
        </div>

        {/* Simple Show Pinyin ON / OFF setting (default OFF) */}
        <button
          type="button"
          role="switch"
          aria-checked={showPinyin}
          onClick={handleTogglePinyin}
          className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] hover:bg-[#F0ECE3] flex items-center justify-between gap-4 transition-colors self-start sm:self-auto cursor-pointer"
        >
          <span className="text-sm font-medium text-[#1F201E] whitespace-nowrap">
            Hiện Pinyin
          </span>
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
              showPinyin ? 'bg-[#5F7A68] text-white' : 'bg-[#E5E1D8] text-[#5E5E59]'
            }`}
          >
            {showPinyin ? 'BẬT' : 'TẮT'}
          </span>
        </button>
      </div>

      {/* Mode Selection */}
      <div className="space-y-3">
        <div className="text-sm font-semibold text-[#1F201E]">Chọn chế độ ôn tập</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setMode('write')}
            className={`p-6 rounded-2xl border text-left space-y-2 transition-colors cursor-pointer ${
              mode === 'write'
                ? 'bg-[#EBF0EC] border-[#5F7A68]'
                : 'bg-white border-[#E5E1D8] hover:border-[#C5D5CA]'
            }`}
          >
            <div className="flex items-center gap-2 text-base font-semibold text-[#1F201E]">
              <PenTool className="w-4 h-4 text-[#4B6353]" />
              <span>Chế độ A · Nhớ và viết chữ</span>
            </div>
            <p className="text-sm text-[#5E5E59] leading-relaxed">
              Hiển thị nghĩa tiếng Việt → bạn tự nhớ và viết lại chữ Hán trên khung vẽ.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setMode('recall')}
            className={`p-6 rounded-2xl border text-left space-y-2 transition-colors cursor-pointer ${
              mode === 'recall'
                ? 'bg-[#EBF0EC] border-[#5F7A68]'
                : 'bg-white border-[#E5E1D8] hover:border-[#C5D5CA]'
            }`}
          >
            <div className="flex items-center gap-2 text-base font-semibold text-[#1F201E]">
              <Eye className="w-4 h-4 text-[#4B6353]" />
              <span>Chế độ B · Nhớ nghĩa tiếng Việt</span>
            </div>
            <p className="text-sm text-[#5E5E59] leading-relaxed">
              Hiển thị chữ Hán → bạn tự nhớ lại nghĩa tiếng Việt trước khi lật đáp án.
            </p>
          </button>
        </div>
      </div>

      {noEligibleMessage && (
        <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-3">
          <p className="text-sm font-medium text-[#1F201E]">{noEligibleMessage}</p>
          {characters.length === 0 && (
            <button
              type="button"
              onClick={onGoToLibrary}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] text-sm font-medium text-[#1F201E] cursor-pointer"
            >
              Mở Kho Hán tự
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={handleStartReview}
        disabled={starting}
        className="w-full min-h-[56px] px-6 py-4 rounded-2xl bg-[#5F7A68] hover:bg-[#4B6353] disabled:opacity-50 text-white font-medium text-base flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
      >
        {starting ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Đang chuẩn bị phiên ôn tập...</span>
          </>
        ) : (
          <span>Bắt đầu ôn tập (Phiên #{nextPreviewSession})</span>
        )}
      </button>
    </div>
  );
}
