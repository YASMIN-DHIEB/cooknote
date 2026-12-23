
jest.mock('react-native-mmkv', () => ({
  createMMKV: jest.fn(() => ({
    getString: jest.fn(),
    set: jest.fn(),
    remove: jest.fn(),
  })),
}));

import { storage } from '../src/storage/mmkv';
import { zustandStorage } from '../src/storage/zustandStorage';

describe('zustandStorage', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should return a stored value', () => {
    jest.spyOn(storage, 'getString').mockReturnValue('test-value');

    expect(zustandStorage.getItem('test-key')).toBe('test-value');
    expect(storage.getString).toHaveBeenCalledWith('test-key');
  });

  it('should return null when the value does not exist', () => {
    jest.spyOn(storage, 'getString').mockReturnValue(undefined);

    expect(zustandStorage.getItem('missing-key')).toBeNull();
  });

  it('should save a value', () => {
    const setSpy = jest.spyOn(storage, 'set');

    zustandStorage.setItem('test-key', 'test-value');

    expect(setSpy).toHaveBeenCalledWith('test-key', 'test-value');
  });

  it('should remove a value', () => {
    const removeSpy = jest.spyOn(storage, 'remove');

    zustandStorage.removeItem('test-key');

    expect(removeSpy).toHaveBeenCalledWith('test-key');
  });
});
