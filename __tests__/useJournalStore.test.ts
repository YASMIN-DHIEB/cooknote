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
});