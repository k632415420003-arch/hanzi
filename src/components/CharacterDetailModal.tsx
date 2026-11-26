import React, { useState } from 'react';
import { Check, Edit3, Layers, PenTool, RotateCcw, Trash2, X } from 'lucide-react';
import {
  deleteCharacter,
  toggleCharacterMastered,
  updateCharacterContent,
} from '../lib/firestoreService';
import { FIELD_LIMITS, type ExampleWord, type HanziCharacter } from '../types';

interface CharacterDetailModalProps {
  userId: string;
  character: HanziCharacter;
  onClose: () => void;
  onOpenFlashcard: (character: HanziCharacter) => void;
  onOpenWriting: (character: HanziCharacter) => void;
}

export function CharacterDetailModal({
  userId,
  character,
  onClose,
  onOpenFlashcard,
  onOpenWriting,
}: CharacterDetailModalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [pinyin, setPinyin] = useState(character.pinyin);
  const [meaning, setMeaning] = useState(character.meaning);
  const [radical, setRadical] = useState(character.radical);
  const [structure, setStructure] = useState(character.structure);
  const [componentExplanation, setComponentExplanation] = useState(character.componentExplanation);
  const [mnemonic, setMnemonic] = useState(character.mnemonic);
  const [examples, setExamples] = useState<ExampleWord[]>(character.examples);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);
    setSaving(true);
    try {
      await updateCharacterContent(userId, character.id, {
        pinyin,
        meaning,
        radical,
        structure,
        componentExplanation,
        mnemonic,
        examples,
      });
      setIsEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu chỉnh sửa.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMastered = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await toggleCharacterMastered(userId, character.id, !character.mastered);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await deleteCharacter(userId, character.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa thẻ này.');
      setSaving(false);
    }
  };

  const updateExample = (idx: number, field: keyof ExampleWord, value: string) => {
    setExamples((prev) => prev.map((ex, i) => (i === idx ? { ...ex, [field]: value } : ex)));
  };

  const addExampleRow = () => {
    if (examples.length >= FIELD_LIMITS.MAX_EXAMPLES) return;
    setExamples((prev) => [...prev, { word: '', pinyin: '', meaning: '' }]);
  };

  const removeExampleRow = (idx: number) => {
    setExamples((prev) => prev.filter((_, i) => i !== idx));
  };

  const hanziSizeClass =
    character.character.length === 1
      ? 'text-5xl'
      : character.character.length === 2
      ? 'text-4xl'
      : 'text-2xl';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-4 md:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl bg-white border border-[#E5E1D8] rounded-3xl p-6 md:p-8 shadow-xl my-auto max-h-[92vh] overflow-y-auto space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-5 min-w-0">
            <div
              className={`min-w-[5rem] min-h-[5rem] px-3.5 py-2 rounded-2xl bg-[#FAF9F6] border border-[#EAE7E0] flex items-center justify-center font-hanzi text-[#1F201E] shrink-0 ${hanziSizeClass}`}
            >
              {character.character}
            </div>
            <div className="min-w-0">
              <div className="text-xl font-semibold text-[#1F201E] break-words">
                {character.meaning}
              </div>
              <div className="text-base font-medium text-[#4B6353] mt-0.5 break-words">
                {character.pinyin}
              </div>
              <div className="text-xs text-[#5E5E59] mt-1">
                {character.mastered ? 'Đã thuộc' : 'Chưa thuộc'}
                <span aria-hidden="true" className="mx-2 text-[#C8C3B8]">·</span>
                {character.lastReviewSession >= 0
                  ? `Ôn tập gần nhất: Phiên ${character.lastReviewSession}`
                  : 'Chưa ôn tập lần nào'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="min-h-[44px] min-w-[44px] rounded-xl text-[#5E5E59] hover:text-[#1F201E] hover:bg-[#FAF9F6] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-[#FDF2F2] border border-[#F3D2D2] text-sm text-[#9B2C2C]">
            {error}
          </div>
        )}

        {confirmDelete && (
          <div className="p-4 rounded-2xl bg-[#FDF2F2] border border-[#F3D2D2] space-y-3">
            <p className="text-sm font-medium text-[#9B2C2C]">
              Bạn có chắc chắn muốn xóa vĩnh viễn thẻ “{character.character}” khỏi Kho Hán tự không?
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={saving}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-medium cursor-pointer"
              >
                {saving ? 'Đang xóa...' : 'Xác nhận xóa'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                disabled={saving}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#E5E1D8] text-[#1F201E] text-sm font-medium cursor-pointer"
              >
                Hủy
              </button>
            </div>
          </div>
        )}

        {isEditing ? (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5E5E59] mb-1">Pinyin *</label>
                <input
                  type="text"
                  value={pinyin}
                  maxLength={FIELD_LIMITS.PINYIN_MAX}
                  onChange={(e) => setPinyin(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#DCD7CD] focus:border-[#5F7A68] focus:outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5E5E59] mb-1">
                  Nghĩa tiếng Việt *
                </label>
                <input
                  type="text"
                  value={meaning}
                  maxLength={FIELD_LIMITS.MEANING_MAX}
                  onChange={(e) => setMeaning(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#DCD7CD] focus:border-[#5F7A68] focus:outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5E5E59] mb-1">Bộ thủ (部首)</label>
                <input
                  type="text"
                  value={radical}
                  maxLength={FIELD_LIMITS.RADICAL_MAX}
                  onChange={(e) => setRadical(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#DCD7CD] focus:border-[#5F7A68] focus:outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5E5E59] mb-1">Cấu trúc</label>
                <input
                  type="text"
                  value={structure}
                  maxLength={FIELD_LIMITS.STRUCTURE_MAX}
                  onChange={(e) => setStructure(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#DCD7CD] focus:border-[#5F7A68] focus:outline-none text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5E5E59] mb-1">
                Giải thích thành phần / chữ ghép
              </label>
              <textarea
                rows={3}
                value={componentExplanation}
                maxLength={FIELD_LIMITS.COMPONENT_MAX}
                onChange={(e) => setComponentExplanation(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD7CD] focus:border-[#5F7A68] focus:outline-none text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5E5E59] mb-1">Mẹo ghi nhớ</label>
              <textarea
                rows={2}
                value={mnemonic}
                maxLength={FIELD_LIMITS.MNEMONIC_MAX}
                onChange={(e) => setMnemonic(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD7CD] focus:border-[#5F7A68] focus:outline-none text-sm"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#5E5E59]">Ví dụ từ vựng (tối đa 3)</span>
                {examples.length < FIELD_LIMITS.MAX_EXAMPLES && (
                  <button
                    type="button"
                    onClick={addExampleRow}
                    className="text-xs font-medium text-[#4B6353] hover:underline cursor-pointer"
                  >
                    + Thêm ví dụ
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {examples.map((ex, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      placeholder="Từ Hán"
                      value={ex.word}
                      maxLength={FIELD_LIMITS.EXAMPLE_WORD_MAX}
                      onChange={(e) => updateExample(idx, 'word', e.target.value)}
                      className="col-span-3 min-h-[40px] px-3 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#DCD7CD] text-sm font-hanzi"
                    />
                    <input
                      type="text"
                      placeholder="Pinyin"
                      value={ex.pinyin}
                      maxLength={FIELD_LIMITS.EXAMPLE_PINYIN_MAX}
                      onChange={(e) => updateExample(idx, 'pinyin', e.target.value)}
                      className="col-span-4 min-h-[40px] px-3 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#DCD7CD] text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Nghĩa tiếng Việt"
                      value={ex.meaning}
                      maxLength={FIELD_LIMITS.EXAMPLE_MEANING_MAX}
                      onChange={(e) => updateExample(idx, 'meaning', e.target.value)}
                      className="col-span-4 min-h-[40px] px-3 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#DCD7CD] text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => removeExampleRow(idx)}
                      aria-label="Xóa ví dụ"
                      className="col-span-1 min-h-[40px] flex items-center justify-center text-[#8A8A83] hover:text-[#9B2C2C] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                disabled={saving}
                className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[#E5E1D8] bg-white text-[#1F201E] text-sm font-medium cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#5F7A68] hover:bg-[#4B6353] text-white text-sm font-medium cursor-pointer"
              >
                {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="space-y-5 pt-2 border-t border-[#EAE7E0]">
              {(character.radical || character.structure) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div className="bg-[#FAF9F6] border border-[#EAE7E0] rounded-2xl p-4">
                    <div className="text-xs font-medium text-[#5E5E59]">Bộ thủ (部首)</div>
                    <div className="text-[#1F201E] font-medium mt-1">
                      {character.radical || '—'}
                    </div>
                  </div>
                  <div className="bg-[#FAF9F6] border border-[#EAE7E0] rounded-2xl p-4">
                    <div className="text-xs font-medium text-[#5E5E59]">Cấu trúc</div>
                    <div className="text-[#1F201E] font-medium mt-1">
                      {character.structure || '—'}
                    </div>
                  </div>
                </div>
              )}

              {character.componentExplanation && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[#5E5E59]">
                    Giải thích thành phần / chữ ghép
                  </div>
                  <p className="text-sm text-[#1F201E] leading-relaxed">
                    {character.componentExplanation}
                  </p>
                </div>
              )}

              {character.mnemonic && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[#5E5E59]">Mẹo ghi nhớ</div>
                  <p className="text-sm text-[#1F201E] leading-relaxed">{character.mnemonic}</p>
                </div>
              )}

              {character.examples.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-[#5E5E59]">Ví dụ từ vựng</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {character.examples.map((ex, idx) => (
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

            {/* Action Bar */}
            <div className="pt-4 border-t border-[#EAE7E0] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenFlashcard(character)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#5F7A68] hover:bg-[#4B6353] text-white text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Layers className="w-4 h-4" />
                  <span>Xem Flashcard</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenWriting(character)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E5E1D8] bg-white hover:bg-[#FAF9F6] text-[#1F201E] text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <PenTool className="w-4 h-4" />
                  <span>Luyện viết</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleMastered}
                  disabled={saving}
                  className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                    character.mastered
                      ? 'bg-[#EBF0EC] border-[#C5D5CA] text-[#354B3D]'
                      : 'bg-white border-[#E5E1D8] text-[#1F201E] hover:bg-[#FAF9F6]'
                  }`}
                >
                  {character.mastered ? <RotateCcw className="w-4 h-4" /> : <Check className="w-4 h-4" />}
                  <span>{character.mastered ? 'Khôi phục chưa thuộc' : 'Đánh dấu đã thuộc'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E5E1D8] bg-white hover:bg-[#FAF9F6] text-[#1F201E] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Sửa</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E5E1D8] bg-white hover:bg-[#FDF2F2] text-[#9B2C2C] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
