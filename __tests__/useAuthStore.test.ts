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

import { storage } from '../src/store/storage';
import { useAuthStore } from '../src/store/useAuthStore';

const account = {
  name: 'Roua',
  email: 'Roua@Example.com',
  password: 'test-password',
  confirmPassword: 'test-password',
};

describe('useAuthStore', () => {
  beforeEach(() => {
    useAuthStore.setState({
      users: [],
      currentUserId: null,
      status: 'idle',
      error: null,
    });
  });

  it('registers without storing the plain password', async () => {
    await expect(useAuthStore.getState().register(account)).resolves.toBe(true);
    expect(useAuthStore.getState().currentUserId).not.toBeNull();
    expect(storage.getString('auth')).not.toContain(account.password);
  });

  it('refuses a wrong confirmation and a used email', async () => {
    const { register } = useAuthStore.getState();

    await expect(
      register({ ...account, confirmPassword: 'other-pass' }),
    ).resolves.toBe(false);

    await register(account);

    await expect(
      register({ ...account, email: ' roua@example.com ' }),
    ).resolves.toBe(false);

    expect(useAuthStore.getState().users).toHaveLength(1);
  });

  it('logs out, rejects a wrong password, then logs in', async () => {
    await useAuthStore.getState().register(account);
    useAuthStore.getState().logout();

    await expect(
      useAuthStore.getState().login(account.email, 'wrong-pass'),
    ).resolves.toBe(false);

    expect(useAuthStore.getState().error).toBe(
      'Incorrect email or password.',
    );

    await expect(
      useAuthStore.getState().login(account.email, account.password),
    ).resolves.toBe(true);
  });

  it('restores the session from storage', async () => {
    await useAuthStore.getState().register(account);

    const saved = storage.getString('auth')!;
    const id = useAuthStore.getState().currentUserId;

    useAuthStore.setState({ users: [], currentUserId: null });
    storage.set('auth', saved);

    await useAuthStore.persist.rehydrate();

    expect(useAuthStore.getState().currentUserId).toBe(id);
  });
});
