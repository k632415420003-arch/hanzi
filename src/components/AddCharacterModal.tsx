import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, Plus, X } from 'lucide-react';
import { createCharacterCard } from '../lib/firestoreService';
import { FIELD_LIMITS, type ExampleWord } from '../types';

interface AddCharacterModalProps {
  userId: string;
  existingCharacters: string[];
  onClose: () => void;
  onSuccess: (addedCount: number) => void;
}

export function AddCharacterModal({
  userId,
  existingCharacters,
  onClose,
  onSuccess,
}: AddCharacterModalProps) {
  const [character, setCharacter] = useState('');
  const [pinyin, setPinyin] = useState('');
  const [meaning, setMeaning] = useState('');
  const [showMore, setShowMore] = useState(false);

  const [radical, setRadical] = useState('');
  const [structure, setStructure] = useState('');
  const [componentExplanation, setComponentExplanation] = useState('');
  const [mnemonic, setMnemonic] = useState('');
  const [examples, setExamples] = useState<ExampleWord[]>([]);

  const [saving, setSaving] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cleanChar = useMemo(() => character.trim().replace(/\s+/g, ''), [character]);
  const isDuplicate = useMemo(
    () => cleanChar.length > 0 && existingCharacters.includes(cleanChar),
    [cleanChar, existingCharacters]
  );

  const resetForm = () => {
    setCharacter('');
    setPinyin('');
    setMeaning('');
    setRadical('');
    setStructure('');
    setComponentExplanation('');
    setMnemonic('');
    setExamples([]);
  };

  const handleSave = async (keepOpen: boolean) => {
    if (saving) return;
    setError(null);
    setAddedFeedback(null);

    if (!cleanChar) {
      setError('Vui lòng nhập chữ Hán (đơn hoặc ghép).');
      return;
    }
    if (!/^[\u4e00-\u9fff]+$/.test(cleanChar)) {
      setError('Vui lòng chỉ nhập các ký tự chữ Hán giản thể hợp lệ.');
      return;
    }
    if (cleanChar.length > FIELD_LIMITS.CHARACTER_MAX) {
      setError(`Mỗi thẻ tối đa ${FIELD_LIMITS.CHARACTER_MAX} chữ Hán.`);
      return;
    }
    if (isDuplicate) {
      setError(`Thẻ "${cleanChar}" đã có trong Kho Hán tự.`);
      return;
    }
    if (!pinyin.trim()) {
      setError('Vui lòng nhập phiên âm Pinyin.');
      return;
    }
    if (!meaning.trim()) {
      setError('Vui lòng nhập nghĩa tiếng Việt.');
      return;
    }

    setSaving(true);
    try {
      await createCharacterCard(userId, {
        character: cleanChar,
        pinyin,
        meaning,
        radical,
        structure,
        componentExplanation,
        mnemonic,
        examples,
      });
      onSuccess(1);
      if (keepOpen) {
        setAddedFeedback(`Đã lưu thẻ "${cleanChar}".`);
        resetForm();
      } else {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu thẻ mới. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  const addExampleRow = () => {
    if (examples.length >= FIELD_LIMITS.MAX_EXAMPLES) return;
    setExamples((prev) => [...prev, { word: '', pinyin: '', meaning: '' }]);
  };

  const updateExample = (idx: number, field: keyof ExampleWord, value: string) => {
    setExamples((prev) => prev.map((ex, i) => (i === idx ? { ...ex, [field]: value } : ex)));
  };

  const removeExampleRow = (idx: number) => {
    setExamples((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-4 md:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-char-title"
    >
      <div className="w-full max-w-xl bg-white border border-[#E5E1D8] rounded-3xl p-6 md:p-8 shadow-xl my-auto max-h-[92vh] overflow-y-auto space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="add-char-title" className="font-editorial text-2xl font-semibold text-[#1F201E]">
              Thêm thẻ Hán tự mới
            </h2>
            <p className="text-sm text-[#5E5E59] mt-1">
              Mỗi thẻ có thể chứa 1 chữ đơn hoặc từ ghép nhiều chữ Hán (ví dụ: 我, 你好, 中国).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Đóng"
            className="min-h-[44px] min-w-[44px] rounded-xl text-[#5E5E59] hover:text-[#1F201E] hover:bg-[#FAF9F6] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {addedFeedback && (
          <div className="p-3.5 rounded-xl bg-[#EBF0EC] border border-[#C5D5CA] text-sm text-[#354B3D]">
            {addedFeedback}
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-xl bg-[#FDF2F2] border border-[#F3D2D2] text-sm text-[#9B2C2C]">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSave(false);
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="hanzi-input" className="block text-sm font-medium text-[#1F201E]">
                Chữ Hán (đơn hoặc ghép) *
              </label>
              <input
                id="hanzi-input"
                type="text"
                value={character}
                maxLength={FIELD_LIMITS.CHARACTER_MAX}
                onChange={(e) => setCharacter(e.target.value)}
                disabled={saving}
                placeholder="Ví dụ: 中国 hoặc 我"
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD7CD] focus:border-[#5F7A68] focus:outline-none text-2xl font-hanzi text-[#1F201E] placeholder:font-sans placeholder:text-sm placeholder:text-[#8A8A83]"
                autoFocus
              />
              {isDuplicate && (
                <p className="text-xs text-[#9B2C2C]">Thẻ “{cleanChar}” đã tồn tại trong kho.</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pinyin-input" className="block text-sm font-medium text-[#1F201E]">
                Pinyin *
              </label>
              <input
                id="pinyin-input"
                type="text"
                value={pinyin}
                maxLength={FIELD_LIMITS.PINYIN_MAX}
                onChange={(e) => setPinyin(e.target.value)}
                disabled={saving}
                placeholder="Ví dụ: zhōng guó"
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD7CD] focus:border-[#5F7A68] focus:outline-none text-sm text-[#1F201E] placeholder:text-[#8A8A83]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="meaning-input" className="block text-sm font-medium text-[#1F201E]">
              Nghĩa tiếng Việt *
            </label>
            <input
              id="meaning-input"
              type="text"
              value={meaning}
              maxLength={FIELD_LIMITS.MEANING_MAX}
              onChange={(e) => setMeaning(e.target.value)}
              disabled={saving}
              placeholder="Ví dụ: Trung Quốc"
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD7CD] focus:border-[#5F7A68] focus:outline-none text-sm text-[#1F201E] placeholder:text-[#8A8A83]"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            className="min-h-[40px] px-1 py-1 text-xs font-medium text-[#4B6353] hover:text-[#354B3D] flex items-center gap-1.5 cursor-pointer"
          >
            {showMore ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            <span>
              {showMore
                ? 'Ẩn thông tin bổ sung'
                : 'Thêm bộ thủ, cấu trúc, ghi chú & ví dụ (không bắt buộc)'}
            </span>
          </button>

          {showMore && (
            <div className="space-y-4 pt-2 border-t border-[#EAE7E0]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#5E5E59]">Bộ thủ (部首)</label>
                  <input
                    type="text"
                    value={radical}
                    maxLength={FIELD_LIMITS.RADICAL_MAX}
                    onChange={(e) => setRadical(e.target.value)}
                    disabled={saving}
                    placeholder="Ví dụ: 囗 (Vi)"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#DCD7CD] focus:border-[#5F7A68] focus:outline-none text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#5E5E59]">Cấu trúc</label>
                  <input
                    type="text"
                    value={structure}
                    maxLength={FIELD_LIMITS.STRUCTURE_MAX}
                    onChange={(e) => setStructure(e.target.value)}
                    disabled={saving}
                    placeholder="Ví dụ: Từ ghép 2 chữ"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#DCD7CD] focus:border-[#5F7A68] focus:outline-none text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#5E5E59]">
                  Giải thích thành phần / chữ ghép
                </label>
                <textarea
                  rows={2}
                  value={componentExplanation}
                  maxLength={FIELD_LIMITS.COMPONENT_MAX}
                  onChange={(e) => setComponentExplanation(e.target.value)}
                  disabled={saving}
                  placeholder="Ví dụ: 中 (trung tâm) + 国 (nước)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD7CD] focus:border-[#5F7A68] focus:outline-none text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#5E5E59]">
                  Mẹo ghi nhớ cá nhân
                </label>
                <textarea
                  rows={2}
                  value={mnemonic}
                  maxLength={FIELD_LIMITS.MNEMONIC_MAX}
                  onChange={(e) => setMnemonic(e.target.value)}
                  disabled={saving}
                  placeholder="Ghi chú mẹo nhớ của riêng bạn..."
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
                      placeholder="Nghĩa"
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
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[#E5E1D8] bg-white hover:bg-[#FAF9F6] text-[#1F201E] text-sm font-medium transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => void handleSave(true)}
              disabled={saving || isDuplicate}
              className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[#C5D5CA] bg-[#EBF0EC] hover:bg-[#DFEAE2] disabled:opacity-45 text-[#354B3D] text-sm font-medium transition-colors cursor-pointer"
            >
              Lưu & thêm tiếp
            </button>
            <button
              type="submit"
              disabled={saving || isDuplicate}
              className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#5F7A68] hover:bg-[#4B6353] disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang lưu...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Lưu thẻ</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
