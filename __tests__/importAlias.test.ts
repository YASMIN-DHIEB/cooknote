import { themes, spacing } from '@/theme';

it('resolves the src alias to the shared theme', () => {
  expect(themes.light.background).not.toBe(themes.dark.background);
  expect(spacing.md).toBeGreaterThan(0);
});
