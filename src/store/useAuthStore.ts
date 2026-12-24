import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RegisterInput, RequestStatus, StoredUser } from '../types/user';
import { createSalt, hashPassword } from '../utils/password';
import { normalizeEmail, validateRegistration } from '../utils/validators';
import { jsonStorage } from './storage';

type AuthState = {
  users: StoredUser[];
  currentUserId: string | null;
  status: RequestStatus;
  error: string | null;
};

type AuthActions = {
  register: (input: RegisterInput) => Promise<boolean>;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
};

const nextFrame = () => new Promise<void>(resolve => setTimeout(resolve, 0));

export const useAuthStore = create<AuthState & AuthActions>()(
  persist(
    (set, get) => {
      const fail = (error: string) => {
        set({ status: 'error', error });
        return false;
      };

      return {
        users: [],
        currentUserId: null,
        status: 'idle',
        error: null,

        register: async input => {
          if (get().status === 'loading') {
            return false;
          }

          const invalid = Object.values(validateRegistration(input))[0];
          if (invalid) {
            return fail(invalid);
          }

          const email = normalizeEmail(input.email);
          if (get().users.some(user => user.email === email)) {
            return fail('This email is already used.');
          }

          set({ status: 'loading', error: null });

          try {
            await nextFrame();

            const passwordSalt = createSalt();
            const user: StoredUser = {
              id: createSalt(),
              name: input.name.trim(),
              email,
              passwordSalt,
              passwordHash: hashPassword(input.password, passwordSalt),
            };

            set(state => ({
              users: [...state.users, user],
              currentUserId: user.id,
              status: 'success',
            }));

            return true;
          } catch {
            return fail('Registration failed. Please try again.');
          }
        },

        login: async (email, password) => {
          if (get().status === 'loading') {
            return false;
          }

          set({ status: 'loading', error: null });

          try {
            await nextFrame();

            const user = get().users.find(
              item => item.email === normalizeEmail(email),
            );

            if (
              !user ||
              user.passwordHash !== hashPassword(password, user.passwordSalt)
            ) {
              return fail('Incorrect email or password.');
            }

            set({ currentUserId: user.id, status: 'success' });
            return true;
          } catch {
            return fail('Login failed. Please try again.');
          }
        },

        logout: () => set({ currentUserId: null, status: 'idle', error: null }),
      };
    },
    {
      name: 'auth',
      version: 1,
      storage: jsonStorage,
      partialize: ({ users, currentUserId }) => ({ users, currentUserId }),
    },
  ),
);
