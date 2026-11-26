import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import type { CharacterFilter, HanziCharacter } from '../types';

interface CharactersViewProps {
  characters: HanziCharacter[];
  onOpenAddModal: () => void;
  onSelectCharacter: (character: HanziCharacter) => void;
  onDeleteCharacter: (character: HanziCharacter) => Promise<void>;
}

export function CharactersView({
  characters,
  onOpenAddModal,
  onSelectCharacter,
  onDeleteCharacter,
}: CharactersViewProps) {
  const [filter, setFilter] = useState<CharacterFilter>('all');
  const [search, setSearch] = useState('');
  const [pendingDelete, setPendingDelete] = useState<HanziCharacter | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return characters.filter((item) => {
      if (filter === 'learning' && item.mastered) return false;
      if (filter === 'mastered' && !item.mastered) return false;
      if (!q) return true;
      return (
        item.character.includes(q) ||
        item.pinyin.toLowerCase().includes(q) ||
        item.meaning.toLowerCase().includes(q) ||
        item.radical.toLowerCase().includes(q)
      );
    });
  }, [characters, filter, search]);

  const handleConfirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      await onDeleteCharacter(pendingDelete);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#1F201E] tracking-tight">
            Kho Hán tự
          </h1>
          <p className="text-sm text-[#5E5E59] mt-1 tabular-nums">
            {characters.length} thẻ trong bộ sưu tập
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddModal}
          className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#5F7A68] hover:bg-[#4B6353] text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm Hán tự</span>
        </button>
      </div>

      {/* Search and Filter Controls */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#8A8A83] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo chữ Hán, pinyin hoặc nghĩa tiếng Việt..."
            className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-xl bg-white border border-[#E5E1D8] focus:border-[#5F7A68] focus:outline-none text-sm text-[#1F201E] placeholder:text-[#8A8A83]"
          />
        </div>

        <div
          className="inline-flex items-center p-1 rounded-xl bg-[#F0ECE3] border border-[#E5E1D8] self-start md:self-auto"
          role="tablist"
          aria-label="Lọc trạng thái chữ Hán"
        >
          {(
            [
              { id: 'all', label: 'Tất cả' },
              { id: 'learning', label: 'Chưa thuộc' },
              { id: 'mastered', label: 'Đã thuộc' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`min-h-[40px] px-4 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                filter === tab.id
                  ? 'bg-white text-[#1F201E] shadow-xs'
                  : 'text-[#5E5E59] hover:text-[#1F201E]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Delete confirmation dialog */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white border border-[#E5E1D8] rounded-3xl p-6 space-y-4 shadow-xl">
            <h2 className="font-editorial text-xl font-semibold text-[#1F201E]">
              Xác nhận xóa từ vựng
            </h2>
            <p className="text-sm text-[#5E5E59] leading-relaxed">
              Bạn có chắc chắn muốn xóa vĩnh viễn thẻ{' '}
              <span className="font-hanzi text-base text-[#1F201E] font-medium">
                {pendingDelete.character}
              </span>{' '}
              ({pendingDelete.meaning}) khỏi Kho Hán tự không?
            </p>
            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                disabled={deleting}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E5E1D8] bg-white hover:bg-[#FAF9F6] text-sm font-medium text-[#1F201E] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={deleting}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-medium cursor-pointer"
              >
                {deleting ? 'Đang xóa...' : 'Xóa vĩnh viễn'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Vocabulary Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5E1D8] rounded-2xl p-12 text-center space-y-3">
          <p className="text-sm text-[#5E5E59]">
            {characters.length === 0
              ? 'Chưa có từ vựng nào. Nhấn “Thêm Hán tự” để bắt đầu.'
              : 'Không tìm thấy thẻ phù hợp với bộ lọc hiện tại.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-[#E5E1D8] hover:border-[#C5D5CA] rounded-2xl p-4 flex items-center gap-4 transition-colors"
            >
              <button
                type="button"
                onClick={() => onSelectCharacter(item)}
                className="flex items-center gap-4 min-w-0 flex-1 text-left cursor-pointer"
              >
                <div
                  className={`font-hanzi text-[#1F201E] min-w-[4.25rem] h-16 px-2.5 rounded-2xl bg-[#FAF9F6] border border-[#EAE7E0] flex items-center justify-center shrink-0 ${
                    item.character.length === 1
                      ? 'text-4xl'
                      : item.character.length === 2
                      ? 'text-2xl'
                      : 'text-lg'
                  }`}
                >
                  {item.character}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-base font-medium text-[#4B6353] truncate">
                      {item.pinyin}
                    </span>
                    <span
                      className={`text-xs shrink-0 ${
                        item.mastered ? 'text-[#4B6353] font-medium' : 'text-[#8A8A83]'
                      }`}
                    >
                      {item.mastered ? 'Đã thuộc' : 'Chưa thuộc'}
                    </span>
                  </div>
                  <div className="text-sm font-medium text-[#1F201E] line-clamp-1">
                    {item.meaning}
                  </div>
                  {(item.radical || item.structure) && (
                    <div className="text-xs text-[#5E5E59] truncate">
                      {[item.radical, item.structure].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPendingDelete(item)}
                aria-label={`Xóa thẻ ${item.character}`}
                title="Xóa từ vựng"
                className="min-h-[44px] min-w-[44px] rounded-xl text-[#8A8A83] hover:text-[#9B2C2C] hover:bg-[#FDF2F2] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
