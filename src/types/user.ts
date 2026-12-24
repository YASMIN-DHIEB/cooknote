export type User = {
  readonly id: string;
  readonly name: string;
  readonly email: string;
};

export type StoredUser = User & {
  readonly passwordSalt: string;
  readonly passwordHash: string;
};

export type RegisterInput = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
};

export type RegisterErrors = Partial<Record<keyof RegisterInput, string>>;


export type RequestStatus = 'idle' | 'loading' | 'success' | 'error';
