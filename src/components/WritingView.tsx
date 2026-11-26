import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, HelpCircle, Loader2, Send, Shuffle, XCircle } from 'lucide-react';
import { evaluateHandwritingViaAI, extractIndividualHanzi } from '../lib/api';
import { saveWritingAttempt } from '../lib/firestoreService';
import type { HanziCharacter, HandwritingEvaluation, WritingAttempt } from '../types';
import { HandwritingCanvas, type HandwritingCanvasHandle } from './HandwritingCanvas';

interface WritingViewProps {
  userId: string;
  characters: HanziCharacter[];
  writingHistory: WritingAttempt[];
  selectedCharacterId: string | null;
  onSelectCharacterId: (id: string) => void;
  onGoToLibrary: () => void;
}

export function WritingView({
  userId,
  characters,
  writingHistory,
  selectedCharacterId,
  onSelectCharacterId,
  onGoToLibrary,
}: WritingViewProps) {
  const canvasRef = useRef<HandwritingCanvasHandle | null>(null);
  const [subCharIndex, setSubCharIndex] = useState(0);
  const [hasInk, setHasInk] = useState(false);
  const [showTraceGuide, setShowTraceGuide] = useState(false);
  const [checking, setChecking] = useState(false);
  const [evaluation, setEvaluation] = useState<HandwritingEvaluation | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeCard = useMemo(() => {
    if (characters.length === 0) return null;
    return characters.find((c) => c.id === selectedCharacterId) ?? characters[0];
  }, [characters, selectedCharacterId]);

  const subChars = useMemo(() => {
    if (!activeCard) return [];
    const list = extractIndividualHanzi(activeCard.character);
    return list.length > 0 ? list : [activeCard.character];
  }, [activeCard]);

  const targetChar = subChars[Math.min(subCharIndex, Math.max(0, subChars.length - 1))] ?? '';

  const charHistory = useMemo(() => {
    if (!activeCard) return [];
    return writingHistory.filter((h) => h.characterId === activeCard.id).slice(0, 5);
  }, [writingHistory, activeCard]);

  useEffect(() => {
    setSubCharIndex(0);
    canvasRef.current?.clear();
    setHasInk(false);
    setEvaluation(null);
    setError(null);
  }, [activeCard?.id]);

  useEffect(() => {
    canvasRef.current?.clear();
    setHasInk(false);
    setEvaluation(null);
    setError(null);
  }, [subCharIndex]);

  if (!activeCard) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <div className="bg-white border border-[#E5E1D8] rounded-3xl p-8 md:p-10 text-center space-y-4">
          <h1 className="font-editorial text-2xl font-semibold text-[#1F201E]">
            Luyện viết chữ Hán
          </h1>
          <p className="text-sm text-[#5E5E59]">
            Kho Hán tự của bạn hiện đang trống. Hãy thêm ít nhất một thẻ để bắt đầu luyện viết.
          </p>
          <button
            type="button"
            onClick={onGoToLibrary}
            className="min-h-[48px] px-6 py-3 rounded-xl bg-[#5F7A68] hover:bg-[#4B6353] text-white font-medium text-sm transition-colors cursor-pointer"
          >
            Đi tới Kho Hán tự
          </button>
        </div>
      </div>
    );
  }

  const handlePickRandom = () => {
    if (characters.length === 0) return;
    if (characters.length === 1) {
      onSelectCharacterId(characters[0].id);
      canvasRef.current?.clear();
      setHasInk(false);
      setEvaluation(null);
      return;
    }
    const pool = characters.filter((c) => c.id !== activeCard.id);
    const randomCard = pool[Math.floor(Math.random() * pool.length)];
    onSelectCharacterId(randomCard.id);
  };

  const handleCheck = async () => {
    if (checking || !targetChar) return;
    const png = canvasRef.current?.exportCleanPng();
    if (!png) {
      setError('Hãy viết chữ vào khung trước khi nhấn Kiểm tra.');
      return;
    }

    setError(null);
    setChecking(true);
    try {
      const result = await evaluateHandwritingViaAI(png, targetChar);
      setEvaluation(result);
      await saveWritingAttempt(userId, activeCard.id, targetChar, result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể kiểm tra chữ viết tay.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#1F201E] tracking-tight">
            Luyện viết
          </h1>
          <p className="text-sm text-[#5E5E59] mt-0.5">
            Viết trực tiếp bằng ngón tay hoặc bút cảm ứng trong khung bên dưới.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={handlePickRandom}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#C5D5CA] bg-[#EBF0EC] hover:bg-[#DFEAE2] text-[#354B3D] text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Shuffle className="w-4 h-4" />
            <span>Từ vựng ngẫu nhiên</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTraceGuide((v) => !v)}
            className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showTraceGuide
                ? 'bg-[#EBF0EC] border-[#C5D5CA] text-[#354B3D]'
                : 'bg-white border-[#E5E1D8] text-[#5E5E59] hover:text-[#1F201E]'
            }`}
          >
            {showTraceGuide ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            <span>{showTraceGuide ? 'Ẩn nét mờ' : 'Hiện nét mờ'}</span>
          </button>
        </div>
      </div>

      {/* Horizontal card selector strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {characters.map((item) => {
          const isSelected = item.id === activeCard.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectCharacterId(item.id)}
              className={`min-h-[48px] min-w-[52px] px-3.5 py-2 rounded-xl border font-hanzi transition-colors shrink-0 cursor-pointer ${
                item.character.length <= 2 ? 'text-2xl' : 'text-lg'
              } ${
                isSelected
                  ? 'bg-[#5F7A68] border-[#5F7A68] text-white'
                  : 'bg-white border-[#E5E1D8] text-[#1F201E] hover:bg-[#F4F2EC]'
              }`}
              title={`${item.character} — ${item.meaning}`}
            >
              {item.character}
            </button>
          );
        })}
      </div>

      {/* Main Writing Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
        <div className="flex flex-col items-center space-y-4">
          {/* Target card & individual character picker for compound words */}
          <div className="w-full max-w-[460px] bg-white border border-[#E5E1D8] rounded-2xl px-6 py-4 space-y-3">
            <div className="flex items-center gap-5">
              <span
                className={`font-hanzi text-[#1F201E] leading-none select-none shrink-0 ${
                  targetChar.length === 1 ? 'text-6xl md:text-7xl' : 'text-5xl'
                }`}
              >
                {targetChar}
              </span>
              <div className="min-w-0">
                <div className="text-lg font-medium text-[#4B6353]">{activeCard.pinyin}</div>
                <div className="text-sm text-[#1F201E] font-medium mt-0.5">
                  {activeCard.meaning}
                </div>
                {subChars.length > 1 && (
                  <div className="text-xs text-[#5E5E59] mt-0.5">
                    Thẻ ghép: <span className="font-hanzi text-sm text-[#1F201E]">{activeCard.character}</span>
                  </div>
                )}
              </div>
            </div>

            {subChars.length > 1 && (
              <div className="pt-2 border-t border-[#EAE7E0] flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#5E5E59] mr-1">Chọn chữ luyện:</span>
                {subChars.map((ch, idx) => (
                  <button
                    key={`${ch}-${idx}`}
                    type="button"
                    onClick={() => setSubCharIndex(idx)}
                    className={`min-h-[40px] min-w-[44px] px-3 py-1 rounded-lg border font-hanzi text-xl transition-colors cursor-pointer ${
                      subCharIndex === idx
                        ? 'bg-[#EBF0EC] border-[#5F7A68] text-[#354B3D]'
                        : 'bg-[#FAF9F6] border-[#E5E1D8] text-[#1F201E] hover:bg-[#F0ECE3]'
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="w-full max-w-[460px] space-y-4">
            <HandwritingCanvas
              ref={canvasRef}
              guideCharacter={targetChar}
              showTraceGuide={showTraceGuide}
              onStrokeChange={setHasInk}
              disabled={checking}
            />

            <button
              type="button"
              onClick={handleCheck}
              disabled={checking || !hasInk}
              className="w-full min-h-[52px] px-6 py-3.5 rounded-xl bg-[#5F7A68] hover:bg-[#4B6353] disabled:opacity-45 disabled:cursor-not-allowed text-white font-medium text-base flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              {checking ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Đang nhận diện và phân tích...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Kiểm tra</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Feedback & History Column */}
        <div className="space-y-4">
          {error && (
            <div className="p-4 rounded-2xl bg-[#FDF2F2] border border-[#F3D2D2] text-sm text-[#9B2C2C]">
              {error}
            </div>
          )}

          <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#1F201E]">Kết quả nhận diện</h2>

            {!evaluation ? (
              <p className="text-sm text-[#5E5E59] leading-relaxed">
                Viết chữ <span className="font-hanzi text-base text-[#1F201E]">{targetChar}</span> vào khung vuông rồi nhấn “Kiểm tra” để AI nhận diện và góp ý về bố cục hình chữ.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  {evaluation.isUnclear ? (
                    <HelpCircle className="w-5 h-5 text-[#9A6B21] shrink-0 mt-0.5" />
                  ) : evaluation.isCorrect ? (
                    <CheckCircle2 className="w-5 h-5 text-[#4B6353] shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-5 h-5 text-[#9B2C2C] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="text-sm font-semibold text-[#1F201E]">
                      {evaluation.isUnclear
                        ? 'Chữ chưa đủ rõ nét — hãy viết lại'
                        : evaluation.isCorrect
                        ? 'Nhận diện: Chính xác'
                        : `Nhận diện: Chưa khớp (thấy chữ "${evaluation.recognizedCharacter}")`}
                    </div>
                    <div className="text-xs text-[#5E5E59] mt-0.5">
                      Cấu trúc: {evaluation.structureFeedback}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#EAE7E0] space-y-3 text-sm">
                  <div>
                    <span className="font-medium text-[#1F201E]">Nhận xét: </span>
                    <span className="text-[#5E5E59]">{evaluation.comment}</span>
                  </div>
                  <div>
                    <span className="font-medium text-[#1F201E]">Gợi ý: </span>
                    <span className="text-[#5E5E59]">{evaluation.suggestion}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {charHistory.length > 0 && (
            <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-3">
              <h3 className="text-xs font-semibold text-[#5E5E59]">
                Lịch sử luyện tập thẻ {activeCard.character}
              </h3>
              <div className="divide-y divide-[#EAE7E0]">
                {charHistory.map((item) => (
                  <div key={item.id} className="py-2.5 first:pt-0 last:pb-0 space-y-0.5">
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={`font-medium ${
                          item.isUnclear
                            ? 'text-[#9A6B21]'
                            : item.isCorrect
                            ? 'text-[#4B6353]'
                            : 'text-[#9B2C2C]'
                        }`}
                      >
                        <span className="font-hanzi mr-1.5 text-[#1F201E]">{item.character}</span>
                        {item.isUnclear
                          ? 'Chưa rõ nét'
                          : item.isCorrect
                          ? 'Chính xác'
                          : `Nhận diện: ${item.recognizedCharacter}`}
                      </span>
                      <span className="text-[#8A8A83]">{item.structureFeedback}</span>
                    </div>
                    <p className="text-xs text-[#5E5E59] line-clamp-2">{item.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
