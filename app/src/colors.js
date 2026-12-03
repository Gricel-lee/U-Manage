// Colour assignment. Colours are expressed as hues; styles.css turns a hue into
// light/dark-theme colours, so the same tactic or category keeps its colour everywhere.

// Distinct hues for IDs (marker and column colours).
const ID_HUES = [211, 27, 146, 338, 266, 47, 187, 2, 96, 300, 166, 232];

// Hues for the categories of nominal dimensions (chips).
const CATEGORY_HUES = [212, 152, 34, 278, 352, 186, 98];

// Ordinal dimensions where a higher level is desirable; for the others it is a cost.
const BENEFIT_DIMENSIONS = new Set(['Positive Effect', 'Uncertainty Reduction']);

export function idHue(index) {
  return ID_HUES[index % ID_HUES.length];
}

export function categoryHue(dimension, categoryName) {
  const index = dimension.categories.findIndex((c) => c.name === categoryName);
  return CATEGORY_HUES[(index < 0 ? 0 : index) % CATEGORY_HUES.length];
}

/** "benefit" (green scale) or "cost" (amber/red scale) for ordinal meters. */
export function polarity(dimension) {
  return BENEFIT_DIMENSIONS.has(dimension.name) ? 'benefit' : 'cost';
}
