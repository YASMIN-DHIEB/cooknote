import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { JournalDraft, JournalEntry } from '../types/journal';
import { jsonStorage } from './storage';
import { useAuthStore } from './useAuthStore';

type JournalState = {
  entriesByUser: Record<string, JournalEntry[]>;
};

type JournalActions = {
  addEntry: (draft: JournalDraft) => boolean;
  updateEntry: (id: string, changes: Partial<JournalDraft>) => boolean;
  removeEntry: (id: string) => boolean;
};

const NO_ENTRIES: JournalEntry[] = [];

function isValidRating(rating: number): boolean {
  return Number.isInteger(rating) && rating >= 1 && rating <= 5;
}

function isValidDraft(draft: JournalDraft): boolean {
  return isValidRating(draft.rating) && !!draft.recipeId.trim() &&
    !!draft.recipeTitle.trim() && Number.isFinite(Date.parse(draft.date)) &&
    typeof draft.comment === 'string' &&
    (draft.photoPath === null || /^recipe-images\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|heic)$/i.test(draft.photoPath));
}

export const useJournalStore = create<JournalState & JournalActions>()(
  persist(
    (set, get) => {
      const updateList = (
        change: (entries: JournalEntry[]) => JournalEntry[],
      ) => {
        const userId = useAuthStore.getState().currentUserId;
        if (!userId) {
          return false;
        }
        set(state => ({
          entriesByUser: {
            ...state.entriesByUser,
            [userId]: change(state.entriesByUser[userId] ?? NO_ENTRIES),
          },
        }));
        return true;
      };

      const hasEntry = (id: string) => {
        const userId = useAuthStore.getState().currentUserId;
        return !!userId && (get().entriesByUser[userId] ?? NO_ENTRIES).some(entry => entry.id === id);
      };
      return {
        entriesByUser: {},

        addEntry: draft => {
          if (!isValidDraft(draft)) {
            return false;
          }
          const id = `${Date.now().toString(36)}-${Math.random()
            .toString(36)
            .slice(2, 8)}`;
          return updateList(entries => [{ ...draft, id }, ...entries]);
        },

        updateEntry: (id, changes) => {
          const userId = useAuthStore.getState().currentUserId;
          const entry = userId ? get().entriesByUser[userId]?.find(item => item.id === id) : undefined;
          if (!entry || !isValidDraft({ ...entry, ...changes })) {
            return false;
          }
          return updateList(entries =>
            entries.map(entry =>
              entry.id === id ? { ...entry, ...changes } : entry,
            ),
          );
        },

        removeEntry: id => hasEntry(id) &&
          updateList(entries => entries.filter(entry => entry.id !== id)),
      };
    },
    { name: 'journal', version: 1, storage: jsonStorage },
  ),
);

export function selectJournalEntries(userId: string | null) {
  return (state: JournalState): JournalEntry[] =>
    (userId ? state.entriesByUser[userId] : undefined) ?? NO_ENTRIES;
}

export function selectAverageRating(
  entries: readonly JournalEntry[],
): number | null {
  if (entries.length === 0) {
    return null;
  }
  return entries.reduce((sum, entry) => sum + entry.rating, 0) / entries.length;
}

export function useJournalEntries(): JournalEntry[] {
  const userId = useAuthStore(state => state.currentUserId);
  return useJournalStore(selectJournalEntries(userId));
}

export function useAverageRating(): number | null {
  const userId = useAuthStore(state => state.currentUserId);
  return useJournalStore(state =>
    selectAverageRating(selectJournalEntries(userId)(state)),
  );
}
