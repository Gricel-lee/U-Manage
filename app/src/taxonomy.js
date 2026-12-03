// Classification framework for uncertainty management tactics: 14 dimensions in 4 groups.
//
// kind: "nominal"  -> categories have no order (shown as coloured chips)
//       "ordinal"  -> categories with a `level` form a scale (shown as a meter)
// multi: true      -> a tactic may belong to several categories ("A; B::evidence")
//
// The spreadsheet column for a dimension must be named exactly like `name`.

const LOW_MEDIUM_HIGH = [
  { name: 'Low', level: 1, description: 'Rated as low.' },
  { name: 'Medium', level: 2, description: 'Rated as medium.' },
  { name: 'High', level: 3, description: 'Rated as high.' },
];

export const GROUPS = [
  { id: 'purpose', name: 'Purpose and applicability' },
  { id: 'impact', name: 'Impact on uncertainty and the system' },
  { id: 'resources', name: 'Resource requirements' },
  { id: 'realisation', name: 'Realisation and assurance' },
];

export const DIMENSIONS = [
  {
    name: 'Purpose',
    group: 'purpose',
    kind: 'nominal',
    multi: true,
    description:
      'The primary intent of the tactic: to identify sources of uncertainty, represent or model uncertainty explicitly, analyse its causes and effects, or mitigate its impact on system goals. Categories are not mutually exclusive.',
    categories: [
      { name: 'Identification', description: 'Supports the identification of uncertainties affecting the system, moving from unspecified or unknown sources to explicitly identified or modelled ones.' },
      { name: 'Representation', description: 'Represents uncertainty, based on a mathematical formalism or as part of a broader modelling method.' },
      { name: 'Analysis', description: 'Analyses the identified uncertainties, directly (e.g., quantifying their magnitude, propagation or impact) or indirectly (e.g., analysing the system and reporting their effects).' },
      { name: 'Mitigation', description: 'Mitigates uncertainty, so that its effects are reduced, controlled or otherwise accommodated.' },
    ],
  },
  {
    name: 'Lifecycle',
    group: 'purpose',
    kind: 'nominal',
    description: 'Whether the tactic is employed at design time, at run time (once the system is operating), or during maintenance.',
    categories: [
      { name: 'Design', description: 'Employed at design time, before the system is operating.' },
      { name: 'Runtime: Proactive', description: 'Employed at run time, in anticipation of a situation that requires it (e.g., based on predictions).' },
      { name: 'Runtime: Reactive', description: 'Employed at run time, triggered by a condition or event in the system or its environment.' },
      { name: 'Runtime: Hybrid', description: 'Employed at run time, combining proactive and reactive activation.' },
      { name: 'Maintenance', description: 'Employed during maintenance, once the system is operating but outside run-time adaptation.' },
    ],
  },
  {
    name: 'Frequency',
    group: 'purpose',
    kind: 'nominal',
    description: 'Whether the tactic can be applied on multiple occasions over time, or only once.',
    categories: [
      { name: 'One-off', description: 'Applied or executed only once.' },
      { name: 'Regular/continuous', description: 'Applied or executed repeatedly over time.' },
    ],
  },
  {
    name: 'Dimensionality',
    group: 'impact',
    kind: 'nominal',
    description: 'Whether the tactic addresses uncertainty originating from one or from multiple uncertainty sources.',
    categories: [
      { name: 'Single uncertainty source', description: 'Addresses uncertainty originating from a single source.' },
      { name: 'Multiple uncertainty sources', description: 'Addresses uncertainty originating from multiple sources.' },
    ],
  },
  {
    name: 'Positive Effect',
    group: 'impact',
    kind: 'ordinal',
    description: 'The beneficial impact of the tactic (e.g., on system goals or relevant properties) and its magnitude. A tactic may have both a positive and a negative effect.',
    categories: [
      { name: 'Not specified', level: 0, description: 'The effect is unclear or not reported.' },
      { name: 'Low', level: 1, description: 'Low beneficial effect.' },
      { name: 'Medium', level: 2, description: 'Medium beneficial effect.' },
      { name: 'High', level: 3, description: 'High beneficial effect.' },
    ],
  },
  {
    name: 'Negative Effect',
    group: 'impact',
    kind: 'ordinal',
    description: 'The detrimental impact or side effects of the tactic (e.g., increasing another source of uncertainty, or harming system properties) and its magnitude.',
    categories: [
      { name: 'Not specified', level: 0, description: 'The effect is unclear or not reported.' },
      { name: 'Low', level: 1, description: 'Low detrimental effect.' },
      { name: 'Medium', level: 2, description: 'Medium detrimental effect.' },
      { name: 'High', level: 3, description: 'High detrimental effect.' },
    ],
  },
  {
    name: 'Uncertainty Reduction',
    group: 'impact',
    kind: 'ordinal',
    description: 'The extent to which the tactic reduces the level of uncertainty originating from the targeted source(s).',
    categories: [
      { name: 'None', level: 0, description: 'Does not reduce the level of uncertainty.' },
      { name: 'Low', level: 1, description: 'Marginally reduces the level of uncertainty.' },
      { name: 'Medium', level: 2, description: 'Moderately reduces the level of uncertainty.' },
      { name: 'High', level: 3, description: 'Substantially reduces the level of uncertainty.' },
    ],
  },
  {
    name: 'Goal Persistence',
    group: 'impact',
    kind: 'nominal',
    description: "Whether the tactic treats the system's goals as fixed, or supports their evolution at run time in response to uncertainty.",
    categories: [
      { name: 'Static', description: "Treats the system's objectives as fixed." },
      { name: 'Dynamic', description: "Supports the evolution of the system's goals or requirements." },
    ],
  },
  {
    name: 'Overhead',
    group: 'resources',
    kind: 'ordinal',
    description: 'The expected computational overhead incurred when executing, adopting or implementing the tactic.',
    categories: LOW_MEDIUM_HIGH,
  },
  {
    name: 'Memory',
    group: 'resources',
    kind: 'ordinal',
    description: 'The amount of memory (storage) required to support the tactic.',
    categories: LOW_MEDIUM_HIGH,
  },
  {
    name: 'Development Effort',
    group: 'resources',
    kind: 'ordinal',
    description: 'The effort required to develop the tactic in a given system.',
    categories: LOW_MEDIUM_HIGH,
  },
  {
    name: 'Deployment Effort',
    group: 'resources',
    kind: 'ordinal',
    description: 'The effort required to deploy or integrate the tactic within an operational system.',
    categories: LOW_MEDIUM_HIGH,
  },
  {
    name: 'Technical Foundation',
    group: 'realisation',
    kind: 'nominal',
    description: 'The type of underlying technique employed to realise the tactic.',
    categories: [
      { name: 'Heuristic', description: 'Realised using heuristics (e.g., rule-based adaptation policies).' },
      { name: 'Metaheuristic', description: 'Realised using metaheuristics (e.g., genetic algorithms, simulated annealing).' },
      { name: 'Formal', description: 'Realised using formal techniques (e.g., model checking, theorem proving).' },
      { name: 'Empirical', description: 'Realised using empirical techniques (e.g., statistical testing, calibration against observed data).' },
      { name: 'Learning based', description: 'Realised using learning-based techniques (e.g., reinforcement learning, neural networks).' },
      { name: 'Hybrid', description: 'Realised by combining techniques of different types.' },
      { name: 'Only representation', description: 'Only represents or models uncertainty, without a technique to actively process or reduce it.' },
    ],
  },
  {
    name: 'Assurance Type',
    group: 'realisation',
    kind: 'nominal',
    description: 'The nature of the evidence or guarantee the tactic provides regarding its effectiveness.',
    categories: [
      { name: 'Formal', description: 'Mathematical proofs of correctness.' },
      { name: 'Probabilistic', description: 'Confidence expressed through thresholds or distributions.' },
      { name: 'Empirical', description: 'Assurance grounded in observed system performance.' },
      { name: 'Analytical', description: 'Assurance based on logic-based reasoning, systematic analysis and evidence rather than proof.' },
      { name: 'No assurance', description: 'No explicit evidence or guarantee of effectiveness.' },
    ],
  },
];

/** Value used for a dimension that has not been classified. */
export const UNDEFINED = '?';

/** Separator between the category and the evidence in a cell. */
export const SEPARATOR = '::';

/** Separator between categories of a multi-category dimension (e.g. Purpose). */
export const MULTI_SEPARATOR = ';';

/** Optional, non-dimension columns that the app understands. */
export const ID_COLUMN = 'ID';
export const INFO_COLUMNS = ['Domain', 'Description', 'Notes'];

export function dimensionByName(name) {
  return DIMENSIONS.find((d) => d.name === name);
}

/** Look up a category ignoring case and surrounding spaces; returns the canonical category or undefined. */
export function findCategory(dimension, text) {
  const key = text.trim().toLowerCase();
  return dimension.categories.find((c) => c.name.toLowerCase() === key);
}
