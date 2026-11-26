import React from 'react';
import { BookOpen, Layers, Plus, Sparkles } from 'lucide-react';
import type { HanziCharacter } from '../types';

interface HomeViewProps {
  characters: HanziCharacter[];
  masteredCount: number;
  eligibleReviewCount: number;
  onAddCharacter: () => void;
  onStartFlashcards: () => void;
  onGoToReview: () => void;
  onSelectCharacter: (character: HanziCharacter) => void;
}

export function HomeView({
  characters,
  masteredCount,
  eligibleReviewCount,
  onAddCharacter,
  onStartFlashcards,
  onGoToReview,
  onSelectCharacter,
}: HomeViewProps) {
  const recentCharacters = characters.slice(0, 6);

  return (
    <div className="max-w-4xl mx-auto space-y-10">
      <header className="space-y-1.5">
        <h1 className="font-editorial text-3xl md:text-4xl font-semibold text-[#1F201E] tracking-tight">
          Bảng học tập hôm nay
        </h1>
        <p className="text-sm md:text-base text-[#5E5E59]">
          Tập trung ghi nhớ và luyện viết chữ Hán giản thể từng bước một.
        </p>
      </header>

      {/* Three essential metrics only */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-label="Tổng quan từ vựng">
        <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6">
          <div className="text-sm text-[#5E5E59]">Tổng số Hán tự</div>
          <div className="mt-2 text-4xl font-semibold text-[#1F201E] tabular-nums">
            {characters.length}
          </div>
        </div>

        <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6">
          <div className="text-sm text-[#5E5E59]">Đã thuộc</div>
          <div className="mt-2 text-4xl font-semibold text-[#4B6353] tabular-nums">
            {masteredCount}
          </div>
        </div>

        <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6">
          <div className="text-sm text-[#5E5E59]">Sẵn sàng ôn tập</div>
          <div className="mt-2 text-4xl font-semibold text-[#1F201E] tabular-nums">
            {eligibleReviewCount}
          </div>
        </div>
      </section>

      {/* Three large touch-friendly action buttons */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4" aria-label="Hành động chính">
        <button
          type="button"
          onClick={onAddCharacter}
          className="min-h-[68px] px-6 py-4 rounded-2xl bg-[#5F7A68] hover:bg-[#4B6353] text-white font-medium text-base flex items-center justify-center gap-3 transition-colors cursor-pointer"
        >
          <Plus className="w-5 h-5 shrink-0" />
          <span>Thêm Hán tự</span>
        </button>

        <button
          type="button"
          onClick={onStartFlashcards}
          disabled={characters.length === 0}
          className="min-h-[68px] px-6 py-4 rounded-2xl bg-white hover:bg-[#F4F2EC] border border-[#E5E1D8] disabled:opacity-45 disabled:cursor-not-allowed text-[#1F201E] font-medium text-base flex items-center justify-center gap-3 transition-colors cursor-pointer"
        >
          <Layers className="w-5 h-5 shrink-0 text-[#5F7A68]" />
          <span>Học Flashcard</span>
        </button>

        <button
          type="button"
          onClick={onGoToReview}
          className="min-h-[68px] px-6 py-4 rounded-2xl bg-white hover:bg-[#F4F2EC] border border-[#E5E1D8] text-[#1F201E] font-medium text-base flex items-center justify-center gap-3 transition-colors cursor-pointer"
        >
          <BookOpen className="w-5 h-5 shrink-0 text-[#5F7A68]" />
          <span>Bắt đầu ôn tập</span>
        </button>
      </section>

      {/* Recently added characters */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-[#1F201E]">Chữ vừa thêm gần đây</h2>

        {recentCharacters.length === 0 ? (
          <div className="bg-white border border-[#E5E1D8] rounded-2xl p-8 text-center space-y-3">
            <Sparkles className="w-6 h-6 text-[#5F7A68] mx-auto" />
            <p className="text-sm text-[#5E5E59]">
              Kho Hán tự của bạn chưa có chữ nào. Hãy nhấn “Thêm Hán tự” để bắt đầu.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-[#E5E1D8] rounded-2xl divide-y divide-[#EAE7E0] overflow-hidden">
            {recentCharacters.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectCharacter(item)}
                className="w-full min-h-[68px] px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#FAF9F6] transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <span
                    className={`font-hanzi text-[#1F201E] min-w-[3.25rem] text-center shrink-0 ${
                      item.character.length === 1
                        ? 'text-3xl'
                        : item.character.length === 2
                        ? 'text-2xl'
                        : 'text-lg'
                    }`}
                  >
                    {item.character}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#1F201E] truncate">
                      {item.meaning}
                    </div>
                    <div className="text-xs text-[#5E5E59] truncate">
                      {[item.pinyin, item.radical].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                </div>
                <span
                  className={`text-xs font-medium shrink-0 ${
                    item.mastered ? 'text-[#4B6353]' : 'text-[#8A8A83]'
                  }`}
                >
                  {item.mastered ? 'Đã thuộc' : 'Chưa thuộc'}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
