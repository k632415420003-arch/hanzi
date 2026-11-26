import React, { useState } from 'react';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Eye, EyeOff } from 'lucide-react';
import type { HanziCharacter } from '../types';

interface FlashcardViewProps {
  characters: HanziCharacter[];
  initialIndex: number;
  onClose: () => void;
  onToggleMastered: (character: HanziCharacter) => Promise<void>;
}

export function FlashcardView({
  characters,
  initialIndex,
  onClose,
  onToggleMastered,
}: FlashcardViewProps) {
  const [index, setIndex] = useState(() =>
    Math.max(0, Math.min(initialIndex, Math.max(0, characters.length - 1)))
  );
  const [showAnswer, setShowAnswer] = useState(false);
  const [showFrontPinyin, setShowFrontPinyin] = useState(false);
  const [showFrontMeaning, setShowFrontMeaning] = useState(false);
  const [toggling, setToggling] = useState(false);

  if (characters.length === 0) {
    return (
      <div className="max-w-2xl mx-auto py-12 text-center space-y-4">
        <p className="text-[#5E5E59]">Chưa có chữ Hán nào để học Flashcard.</p>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[48px] px-6 py-3 rounded-xl bg-[#5F7A68] text-white font-medium text-sm cursor-pointer"
        >
          Quay lại
        </button>
      </div>
    );
  }

  const safeIndex = Math.min(index, characters.length - 1);
  const current = characters[safeIndex];

  const handlePrev = () => {
    setShowAnswer(false);
    setIndex((prev) => (prev > 0 ? prev - 1 : characters.length - 1));
  };

  const handleNext = () => {
    setShowAnswer(false);
    setIndex((prev) => (prev < characters.length - 1 ? prev + 1 : 0));
  };

  const handleToggleMastered = async () => {
    if (toggling) return;
    setToggling(true);
    try {
      await onToggleMastered(current);
    } finally {
      setToggling(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] px-3 py-2 -ml-3 rounded-xl text-[#5E5E59] hover:text-[#1F201E] hover:bg-[#F2EFE8] flex items-center gap-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>

        <div className="text-sm text-[#5E5E59] tabular-nums">
          Thẻ {safeIndex + 1} / {characters.length}
          <span aria-hidden="true" className="mx-2 text-[#C8C3B8]">·</span>
          <span className={current.mastered ? 'text-[#4B6353] font-medium' : 'text-[#5E5E59]'}>
            {current.mastered ? 'Đã thuộc' : 'Đang học'}
          </span>
        </div>
      </div>

      {/* Optional front hint toggles */}
      {!showAnswer && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setShowFrontPinyin((v) => !v)}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showFrontPinyin
                ? 'bg-[#EBF0EC] border-[#C5D5CA] text-[#354B3D]'
                : 'bg-white border-[#E5E1D8] text-[#5E5E59] hover:text-[#1F201E]'
            }`}
          >
            {showFrontPinyin ? 'Ẩn Pinyin mặt trước' : 'Hiện Pinyin mặt trước'}
          </button>
          <button
            type="button"
            onClick={() => setShowFrontMeaning((v) => !v)}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showFrontMeaning
                ? 'bg-[#EBF0EC] border-[#C5D5CA] text-[#354B3D]'
                : 'bg-white border-[#E5E1D8] text-[#5E5E59] hover:text-[#1F201E]'
            }`}
          >
            {showFrontMeaning ? 'Ẩn nghĩa mặt trước' : 'Hiện nghĩa mặt trước'}
          </button>
        </div>
      )}

      {/* Main Flashcard Surface */}
      <div className="bg-white border border-[#E5E1D8] rounded-3xl p-8 md:p-12 min-h-[380px] flex flex-col justify-between">
        {/* Front */}
        <div className="flex flex-col items-center text-center py-4">
          <div
            className={`font-hanzi font-normal text-[#1F201E] leading-tight select-none break-words max-w-full ${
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

          {!showAnswer && (showFrontPinyin || showFrontMeaning) && (
            <div className="mt-6 space-y-1.5">
              {showFrontPinyin && (
                <div className="text-xl font-medium text-[#4B6353]">{current.pinyin}</div>
              )}
              {showFrontMeaning && (
                <div className="text-lg text-[#5E5E59]">{current.meaning}</div>
              )}
            </div>
          )}
        </div>

        {/* Back */}
        {showAnswer && (
          <div className="mt-6 pt-8 border-t border-[#EAE7E0] space-y-6">
            <div className="flex flex-col md:flex-row md:items-baseline justify-between gap-3">
              <div>
                <div className="text-2xl font-semibold text-[#1F201E]">{current.meaning}</div>
                <div className="text-lg font-medium text-[#4B6353] mt-1">{current.pinyin}</div>
              </div>
              {(current.radical || current.structure) && (
                <div className="text-sm text-[#5E5E59]">
                  {current.radical && (
                    <>
                      Bộ thủ: <span className="text-[#1F201E] font-medium">{current.radical}</span>
                    </>
                  )}
                  {current.radical && current.structure && (
                    <span aria-hidden="true" className="mx-2 text-[#C8C3B8]">·</span>
                  )}
                  {current.structure && (
                    <>
                      Cấu trúc: <span className="text-[#1F201E] font-medium">{current.structure}</span>
                    </>
                  )}
                </div>
              )}
            </div>

            {(current.componentExplanation || current.mnemonic) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                {current.componentExplanation && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-[#5E5E59]">
                      Giải thích thành phần / chữ ghép
                    </div>
                    <p className="text-sm text-[#1F201E] leading-relaxed">
                      {current.componentExplanation}
                    </p>
                  </div>
                )}

                {current.mnemonic && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-[#5E5E59]">Mẹo ghi nhớ</div>
                    <p className="text-sm text-[#1F201E] leading-relaxed">{current.mnemonic}</p>
                  </div>
                )}
              </div>
            )}

            {current.examples.length > 0 && (
              <div className="pt-2 space-y-2.5">
                <div className="text-xs font-semibold text-[#5E5E59]">
                  Từ vựng ví dụ thông dụng
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {current.examples.map((ex, idx) => (
                    <div
                      key={`${ex.word}-${idx}`}
                      className="bg-[#FAF9F6] border border-[#EAE7E0] rounded-xl px-4 py-3"
                    >
                      <div className="font-hanzi text-lg text-[#1F201E]">{ex.word}</div>
                      <div className="text-xs text-[#4B6353] mt-0.5">{ex.pinyin}</div>
                      <div className="text-xs text-[#5E5E59] mt-0.5">{ex.meaning}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Strictly only the 4 requested controls: Previous, Next, Show answer, Mark as mastered */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={handlePrev}
          className="min-h-[52px] px-4 py-3 rounded-xl border border-[#E5E1D8] bg-white hover:bg-[#F4F2EC] text-[#1F201E] font-medium text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Trước</span>
        </button>

        <button
          type="button"
          onClick={() => setShowAnswer((v) => !v)}
          className="min-h-[52px] px-4 py-3 rounded-xl bg-[#5F7A68] hover:bg-[#4B6353] text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
        >
          {showAnswer ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          <span>{showAnswer ? 'Ẩn đáp án' : 'Xem đáp án'}</span>
        </button>

        <button
          type="button"
          onClick={handleToggleMastered}
          disabled={toggling}
          className={`min-h-[52px] px-4 py-3 rounded-xl border font-medium text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
            current.mastered
              ? 'bg-[#EBF0EC] border-[#C5D5CA] text-[#354B3D] hover:bg-[#DFEAE2]'
              : 'bg-white border-[#E5E1D8] text-[#1F201E] hover:bg-[#F4F2EC]'
          }`}
        >
          <Check className="w-4 h-4" />
          <span>{current.mastered ? 'Đã thuộc' : 'Đánh dấu đã thuộc'}</span>
        </button>

        <button
          type="button"
          onClick={handleNext}
          className="min-h-[52px] px-4 py-3 rounded-xl border border-[#E5E1D8] bg-white hover:bg-[#F4F2EC] text-[#1F201E] font-medium text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
        >
          <span>Tiếp</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
