import { pbkdf2Sync, randomBytes } from 'react-native-quick-crypto';

const ITERATIONS = 100_000;
const KEY_LENGTH = 32;

export function createSalt(): string {
  return randomBytes(16).toString('hex');
}

export function hashPassword(password: string, salt: string): string {
  return pbkdf2Sync(password, salt, ITERATIONS, KEY_LENGTH, 'sha256').toString('hex');
}
