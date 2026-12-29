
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
jest.mock('../src/services/recipeImageService', () => ({
  deleteRecipeImage: jest.fn(async () => true),
  resolveRecipeImageUri: () => null,
}));

import React from 'react';
import { Alert, Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { JournalDetailScreen } from '../src/screens/JournalDetailScreen';
import { JournalListScreen } from '../src/screens/JournalListScreen';
import { deleteRecipeImage } from '../src/services/recipeImageService';
import { useAuthStore } from '../src/store/useAuthStore';
import { zustandStorage } from '../src/store/storage';
import {
  selectJournalEntries,
  useJournalStore,
} from '../src/store/useJournalStore';

let renderer: ReactTestRenderer.ReactTestRenderer | undefined;

async function render(element: React.ReactElement) {
  await act(() => {
    renderer = ReactTestRenderer.create(element);
  });
  return renderer!.root;
}

async function press(
  root: ReactTestRenderer.ReactTestInstance,
  testID: string,
) {
  await act(() => {
    root
      .find(node => node.props.testID === testID && !!node.props.onPress)
      .props.onPress();
  });
}

const entries = () =>
  selectJournalEntries('user-a')(useJournalStore.getState());
const texts = (root: ReactTestRenderer.ReactTestInstance) =>
  root.findAllByType(Text).map(node => node.props.children);

describe('journal screens', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await act(() => {
      useAuthStore.setState({ currentUserId: 'user-a' });
      useJournalStore.setState({ entriesByUser: {} });
      useJournalStore.getState().addEntry({
        recipeId: 'r-1',
        recipeTitle: 'Tuna pasta',
        photoPath: 'recipe-images/a.jpg',
        date: '2026-12-24T12:00:00.000Z',
        rating: 4,
        comment: 'Good',
      });
    });
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await act(() => renderer?.unmount());
    renderer = undefined;
  });

  it('lists entries, shows the average and opens one', async () => {
    const onSelect = jest.fn();
    const root = await render(
      <JournalListScreen onAdd={jest.fn()} onSelect={onSelect} />,
    );
    const { id } = entries()[0]!;

    await press(root, `entry-${id}`);

    expect(texts(root)).toContain('Average rating: 4.0 / 5');
    expect(onSelect).toHaveBeenCalledWith(id);
  });

  it('deletes an entry and its photo after confirmation', async () => {
    const alert = jest
      .spyOn(Alert, 'alert')
      .mockImplementation(() => undefined);
    const onDeleted = jest.fn();
    const root = await render(
      <JournalDetailScreen
        entryId={entries()[0]!.id}
        onDeleted={onDeleted}
        onEdit={jest.fn()}
      />,
    );

    await press(root, 'delete-entry');
    expect(entries()).toHaveLength(1);

    await act(() => alert.mock.calls[0]![2]![1]!.onPress!());

    expect(entries()).toHaveLength(0);
    expect(deleteRecipeImage).toHaveBeenCalledWith('recipe-images/a.jpg');
    expect(onDeleted).toHaveBeenCalled();
  });

  it('keeps the entry and photo when deletion cannot be persisted, then retries', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const onDeleted = jest.fn();
    const root = await render(<JournalDetailScreen entryId={entries()[0]!.id} onDeleted={onDeleted} onEdit={jest.fn()} />);
    await press(root, 'delete-entry');
    const confirm = alert.mock.calls[0]?.[2]?.find(button => button.text === 'Delete')?.onPress;
    if (!confirm) throw new Error('Delete confirmation missing.');
    jest.spyOn(zustandStorage, 'setItem').mockImplementationOnce(() => { throw new Error('Disk full'); });
    await act(() => { confirm(); });
    expect(entries()).toHaveLength(1);
    expect(onDeleted).not.toHaveBeenCalled();
    expect(deleteRecipeImage).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith('Entry not deleted', expect.any(String));
    await act(() => { confirm(); });
    expect(entries()).toHaveLength(0);
    expect(onDeleted).toHaveBeenCalledTimes(1);
  });

  it('does not remove a photo still used by another saved entry', async () => {
    await act(() => {
      useAuthStore.setState({ currentUserId: 'user-b' });
      useJournalStore.getState().addEntry({
        recipeId: 'r-2', recipeTitle: 'Other entry', rating: 3,
        comment: '', date: '2026-12-24T12:00:00.000Z', photoPath: 'recipe-images/a.jpg',
      });
      useAuthStore.setState({ currentUserId: 'user-a' });
    });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest.mocked(deleteRecipeImage).mockClear();
    const root = await render(<JournalDetailScreen entryId={entries()[0]!.id} onDeleted={jest.fn()} onEdit={jest.fn()} />);
    await press(root, 'delete-entry');
    const confirm = alert.mock.calls[0]?.[2]?.find(button => button.text === 'Delete')?.onPress;
    if (!confirm) throw new Error('Delete confirmation missing.');
    await act(() => { confirm(); });
    expect(entries()).toHaveLength(0);
    expect(deleteRecipeImage).not.toHaveBeenCalled();
  });
});
