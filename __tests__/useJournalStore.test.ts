jest.mock('react-native-mmkv', () => {
  const mockData = new Map<string, string>();
  return {
    createMMKV: () => ({
      getString: (key: string) => mockData.get(key),
      set: (key: string, value: string) => mockData.set(key, value),
      remove: (key: string) => mockData.delete(key),
    }),
  };
});
jest.mock('react-native-quick-crypto', () => require('crypto'));

import { useAuthStore } from '../src/store/useAuthStore';
import { storage } from '../src/store/storage';
import {
  selectAverageRating,
  selectJournalEntries,
  useJournalStore,
} from '../src/store/useJournalStore';

const draft = {
  recipeId: 'r-1',
  recipeTitle: 'Tuna pasta',
  photoPath: null,
  date: '2026-12-24T12:00:00.000Z',
  rating: 4,
  comment: 'Good',
};

const entriesOf = (userId: string) =>
  selectJournalEntries(userId)(useJournalStore.getState());

describe('useJournalStore', () => {
  beforeEach(() => {
    useJournalStore.setState({ entriesByUser: {} });
    useAuthStore.setState({ currentUserId: 'user-a' });
  });

  it('adds, updates and removes an entry', () => {
    expect(useJournalStore.getState().addEntry(draft)).toBe(true);
    const { id } = entriesOf('user-a')[0]!;

    useJournalStore.getState().updateEntry(id, { comment: 'Great' });
    expect(entriesOf('user-a')[0]!.comment).toBe('Great');

    useJournalStore.getState().removeEntry(id);
    expect(entriesOf('user-a')).toHaveLength(0);
  });

  it('refuses a rating outside 1 to 5', () => {
    expect(useJournalStore.getState().addEntry({ ...draft, rating: 6 })).toBe(
      false,
    );
    expect(entriesOf('user-a')).toHaveLength(0);
  });

  it('computes the average rating', () => {
    useJournalStore.getState().addEntry(draft);
    useJournalStore.getState().addEntry({ ...draft, rating: 5 });

    expect(selectAverageRating(entriesOf('user-a'))).toBe(4.5);
    expect(selectAverageRating([])).toBeNull();
  });

  it('keeps each user journal separate', () => {
    useJournalStore.getState().addEntry(draft);
    useAuthStore.setState({ currentUserId: 'user-b' });

    expect(entriesOf('user-b')).toHaveLength(0);
    expect(entriesOf('user-a')).toHaveLength(1);
  });

  it('rehydrates journal entries from MMKV without mixing users', async () => {
    useJournalStore.getState().addEntry(draft);
    const saved = storage.getString('journal');
    if (saved === undefined) throw new Error('Journal was not persisted.');
    useJournalStore.setState({ entriesByUser: {} });
    storage.set('journal', saved);
    await useJournalStore.persist.rehydrate();
    expect(entriesOf('user-a')[0]).toMatchObject(draft);
    expect(entriesOf('user-b')).toEqual([]);
  });

  it('rejects missing entries and invalid edits across accounts', () => {
    useJournalStore.getState().addEntry(draft);
    const entry = entriesOf('user-a')[0];
    if (!entry) throw new Error('Expected an entry.');
    expect(useJournalStore.getState().updateEntry(entry.id, { date: 'invalid' })).toBe(false);
    useAuthStore.setState({ currentUserId: 'user-b' });
    expect(useJournalStore.getState().updateEntry(entry.id, { comment: 'Changed' })).toBe(false);
    expect(useJournalStore.getState().removeEntry(entry.id)).toBe(false);
    expect(entriesOf('user-a')[0]?.comment).toBe(draft.comment);
  });
});
