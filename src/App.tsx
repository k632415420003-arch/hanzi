import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Home, Library, Loader2, PenTool } from 'lucide-react';
import { AddCharacterModal } from './components/AddCharacterModal';
import { CharacterDetailModal } from './components/CharacterDetailModal';
import { CharactersView } from './components/CharactersView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FlashcardView } from './components/FlashcardView';
import { HomeView } from './components/HomeView';
import { isEligibleForSession, ReviewView } from './components/ReviewView';
import { WritingView } from './components/WritingView';
import {
  DEFAULT_WORKSPACE_ID,
  deleteCharacter,
  ensureWorkspace,
  subscribeCharacters,
  subscribeWorkspace,
  subscribeWritingHistory,
  toggleCharacterMastered,
} from './lib/firestoreService';
import type { HanziCharacter, NavSection, UserWorkspace, WritingAttempt } from './types';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Trang chủ', icon: Home },
  { id: 'library', label: 'Kho Hán tự', icon: Library },
  { id: 'writing', label: 'Luyện viết', icon: PenTool },
  { id: 'review', label: 'Ôn tập', icon: BookOpen },
];

function HanziLabApp() {
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [workspace, setWorkspace] = useState<UserWorkspace | null>(null);
  const [characters, setCharacters] = useState<HanziCharacter[]>([]);
  const [writingHistory, setWritingHistory] = useState<WritingAttempt[]>([]);
  const [dataError, setDataError] = useState<Error | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [showAddModal, setShowAddModal] = useState(false);
  const [detailCharacterId, setDetailCharacterId] = useState<string | null>(null);
  const [flashcardIndex, setFlashcardIndex] = useState<number | null>(null);
  const [writingCharacterId, setWritingCharacterId] = useState<string | null>(null);

  if (dataError) {
    throw dataError;
  }

  useEffect(() => {
    let active = true;
    let unsubWorkspace: (() => void) | undefined;
    let unsubChars: (() => void) | undefined;
    let unsubHistory: (() => void) | undefined;

    ensureWorkspace(DEFAULT_WORKSPACE_ID)
      .then(() => {
        if (!active) return;
        setWorkspaceReady(true);
        unsubWorkspace = subscribeWorkspace(
          DEFAULT_WORKSPACE_ID,
          (ws) => setWorkspace(ws),
          (err) => setDataError(err)
        );
        unsubChars = subscribeCharacters(
          DEFAULT_WORKSPACE_ID,
          (list) => setCharacters(list),
          (err) => setDataError(err)
        );
        unsubHistory = subscribeWritingHistory(
          DEFAULT_WORKSPACE_ID,
          (attempts) => setWritingHistory(attempts),
          (err) => setDataError(err)
        );
      })
      .catch((err) => {
        if (active) {
          setDataError(err instanceof Error ? err : new Error(String(err)));
        }
      });

    return () => {
      active = false;
      unsubWorkspace?.();
      unsubChars?.();
      unsubHistory?.();
    };
  }, []);

  const masteredCount = useMemo(
    () => characters.filter((c) => c.mastered).length,
    [characters]
  );

  const eligibleReviewCount = useMemo(
    () => characters.filter((c) => isEligibleForSession(c)).length,
    [characters]
  );

  const detailCharacter = useMemo(
    () => characters.find((c) => c.id === detailCharacterId) ?? null,
    [characters, detailCharacterId]
  );

  const handleNavigate = (section: NavSection) => {
    setFlashcardIndex(null);
    setDetailCharacterId(null);
    setActiveSection(section);
  };

  const openFlashcardsFromCharacter = (character: HanziCharacter) => {
    const idx = characters.findIndex((c) => c.id === character.id);
    setDetailCharacterId(null);
    setFlashcardIndex(idx >= 0 ? idx : 0);
  };

  const openWritingFromCharacter = (character: HanziCharacter) => {
    setDetailCharacterId(null);
    setFlashcardIndex(null);
    setWritingCharacterId(character.id);
    setActiveSection('writing');
  };

  if (!workspaceReady) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm text-[#5E5E59]">
          <Loader2 className="w-5 h-5 animate-spin text-[#5F7A68]" />
          <span>Đang tải HANZI LAB...</span>
        </div>
      </div>
    );
  }

  const resolvedWorkspace: UserWorkspace = workspace ?? {
    workspaceId: DEFAULT_WORKSPACE_ID,
    reviewSessionCount: 0,
    showPinyinDefault: false,
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1F201E] flex flex-col lg:flex-row">
      {/* Landscape Tablet Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-[#EAE7E0] bg-[#FAF9F6] px-4 py-6 justify-between">
        <div className="space-y-8">
          <div className="px-3">
            <span className="font-editorial text-xl font-semibold tracking-tight text-[#1F201E]">
              HANZI LAB
            </span>
          </div>

          <nav className="space-y-1.5" aria-label="Điều hướng chính">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id && flashcardIndex === null;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#EBF0EC] text-[#354B3D]'
                      : 'text-[#5E5E59] hover:text-[#1F201E] hover:bg-[#F2EFE8]'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#4B6353]' : ''}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-[#EAE7E0] px-3">
          <div className="text-xs text-[#8A8A83]">Chữ Hán giản thể · HSK 1</div>
        </div>
      </aside>

      {/* Portrait Tablet Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 h-14 px-5 bg-[#FAF9F6]/90 backdrop-blur-md border-b border-[#EAE7E0] flex items-center justify-between gap-4">
        <span className="font-editorial text-lg font-semibold tracking-tight text-[#1F201E] whitespace-nowrap shrink-0">
          HANZI LAB
        </span>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 px-5 py-7 md:px-10 md:py-10 pb-24 lg:pb-12">
        {flashcardIndex !== null ? (
          <FlashcardView
            characters={characters}
            initialIndex={flashcardIndex}
            onClose={() => setFlashcardIndex(null)}
            onToggleMastered={(char) =>
              toggleCharacterMastered(DEFAULT_WORKSPACE_ID, char.id, !char.mastered)
            }
          />
        ) : activeSection === 'home' ? (
          <HomeView
            characters={characters}
            masteredCount={masteredCount}
            eligibleReviewCount={eligibleReviewCount}
            onAddCharacter={() => setShowAddModal(true)}
            onStartFlashcards={() => {
              if (characters.length > 0) setFlashcardIndex(0);
            }}
            onGoToReview={() => handleNavigate('review')}
            onSelectCharacter={(char) => setDetailCharacterId(char.id)}
          />
        ) : activeSection === 'library' ? (
          <CharactersView
            characters={characters}
            onOpenAddModal={() => setShowAddModal(true)}
            onSelectCharacter={(char) => setDetailCharacterId(char.id)}
            onDeleteCharacter={(char) => deleteCharacter(DEFAULT_WORKSPACE_ID, char.id)}
          />
        ) : activeSection === 'writing' ? (
          <WritingView
            userId={DEFAULT_WORKSPACE_ID}
            characters={characters}
            writingHistory={writingHistory}
            selectedCharacterId={writingCharacterId}
            onSelectCharacterId={setWritingCharacterId}
            onGoToLibrary={() => handleNavigate('library')}
          />
        ) : (
          <ReviewView
            userId={DEFAULT_WORKSPACE_ID}
            workspace={resolvedWorkspace}
            characters={characters}
            onGoToLibrary={() => handleNavigate('library')}
          />
        )}
      </main>

      {/* Portrait Tablet Bottom Tab Bar */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-[#FAF9F6]/95 backdrop-blur-md border-t border-[#EAE7E0] grid grid-cols-4 items-center px-2"
        aria-label="Điều hướng chính"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id && flashcardIndex === null;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer ${
                isActive ? 'text-[#354B3D]' : 'text-[#5E5E59]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Add Character Modal */}
      {showAddModal && (
        <AddCharacterModal
          userId={DEFAULT_WORKSPACE_ID}
          existingCharacters={characters.map((c) => c.character)}
          onClose={() => setShowAddModal(false)}
          onSuccess={() => {}}
        />
      )}

      {/* Character Detail / Edit Modal */}
      {detailCharacter && (
        <CharacterDetailModal
          userId={DEFAULT_WORKSPACE_ID}
          character={detailCharacter}
          onClose={() => setDetailCharacterId(null)}
          onOpenFlashcard={openFlashcardsFromCharacter}
          onOpenWriting={openWritingFromCharacter}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HanziLabApp />
    </ErrorBoundary>
  );
}
