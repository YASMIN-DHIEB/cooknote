import { parseRecipeQr } from '../src/utils/recipeQr';

it('accepts the assignment format and the legacy format', () => {
  expect(parseRecipeQr('cooknote://recipe/breakfast-shakshuka')).toBe('breakfast-shakshuka');
  expect(parseRecipeQr('cooknote:recipe:user-abc-123')).toBe('user-abc-123');
});

it('rejects unrelated and malformed codes', () => {
  for (const value of [
    undefined, '', 'https://example.com', 'cooknote:recipe:', 'cooknote://recipe/',
    'cooknote:recipe:../other', 'cooknote://recipe/a?b', 'cooknote://recipe/a#b',
    'cooknote://recipe/a/b', 'cooknote://recipe/%61', 'cooknote://recipe/a\n',
    `cooknote://recipe/${'a'.repeat(129)}`,
  ]) {
    expect(parseRecipeQr(value)).toBeNull();
  }
});
