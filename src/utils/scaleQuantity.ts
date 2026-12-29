/** Scale a numeric ingredient quantity to a serving count, rounded to three decimals. */
export function scaleQuantity(
  quantity: number | null | undefined,
  selectedServings: number | null | undefined,
  originalServings: number | null | undefined,
): number | null {
  if (
    typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity < 0 ||
    typeof selectedServings !== 'number' || !Number.isFinite(selectedServings) || selectedServings <= 0 ||
    typeof originalServings !== 'number' || !Number.isFinite(originalServings) || originalServings <= 0
  ) {
    return null;
  }
  const scaled = quantity * (selectedServings / originalServings);
  if (!Number.isFinite(scaled)) return null;
  return Number(scaled.toFixed(3));
}
