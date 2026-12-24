import { normalizeEmail, validateRegistration } from '../src/utils/validators';

const valid = {
  name: 'Roua',
  email: 'roua@example.com',
  password: 'test-password',
  confirmPassword: 'test-password',
};

describe('validators', () => {
  it('normalizes an email', () => {
    expect(normalizeEmail('  Roua@Example.COM ')).toBe('roua@example.com');
  });

  it('accepts a valid registration', () => {
    expect(validateRegistration(valid)).toEqual({});
  });

  it('returns one error per invalid field', () => {
    const errors = validateRegistration({
      name: ' ',
      email: 'roua',
      password: '123',
      confirmPassword: '456',
    });

    expect(Object.keys(errors)).toEqual([
      'name',
      'email',
      'password',
      'confirmPassword',
    ]);
  });
});
