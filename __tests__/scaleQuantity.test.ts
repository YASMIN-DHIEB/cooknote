import { scaleQuantity } from '../src/utils/scaleQuantity';

it.each([
  [4, 4, 2, 8],
  [3, 1, 2, 1.5],
  [1, 1, 3, 0.333],
  [2.5, 3, 2, 3.75],
  [7, 2, 2, 7],
  [0, 8, 2, 0],
])('scales %s for %s people from %s servings', (quantity, selected, original, expected) => {
  expect(scaleQuantity(quantity, selected, original)).toBe(expected);
});

it('rejects missing, negative and non-finite quantities or invalid serving counts', () => {
  for (const quantity of [null, undefined, -1, NaN, Infinity]) {
    expect(scaleQuantity(quantity, 2, 2)).toBeNull();
  }
  for (const servings of [null, undefined, 0, -1, NaN, Infinity]) {
    expect(scaleQuantity(1, servings, 2)).toBeNull();
    expect(scaleQuantity(1, 2, servings)).toBeNull();
  }
  expect(scaleQuantity(Number.MAX_VALUE, 8, 1)).toBeNull();
});
