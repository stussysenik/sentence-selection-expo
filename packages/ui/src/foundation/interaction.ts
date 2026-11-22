import { carbonTokens } from '../tokens/generated'

export const INTERACTION_DIMENSIONS = {
  words: {
    label: 'Words',
    rule: 'Chrome strings are a noun, a value, or a command of at most two words',
    source: 'IxDF 1D — words are meaningful and simple to understand',
  },
  visual: {
    label: 'Visual representations',
    rule: 'Monochrome surface carries the layout; colour marks state only',
    source: 'IxDF 2D — images, typography, and icons supplement words',
  },
  space: {
    label: 'Physical objects or space',
    rule: 'Both platforms use the 8pt rhythm and the same 48px target floor',
    source: 'IxDF 3D — device and surrounding space shape the interaction',
  },
  time: {
    label: 'Time',
    rule: 'Motion uses mirrored Carbon durations and stops under reduced motion',
    source: 'IxDF 4D — media changes over time and must give progress feedback',
  },
  behaviour: {
    label: 'Behaviour',
    rule: 'Every action changes a visible state and stays reversible',
    source: 'IxDF 5D — mechanism and reaction complete the dialogue',
  },
} as const

export const UNIVERSAL_DESIGN = {
  equitableUse: {
    label: 'Equitable use',
    check: 'Every icon control carries a visible or spoken noun',
  },
  flexibility: {
    label: 'Flexible use',
    check: 'Web controls are reachable by pointer and keyboard',
  },
  simpleUse: {
    label: 'Simple and intuitive use',
    check: 'The first meaningful action needs no instruction',
  },
  perceptibleInformation: {
    label: 'Perceptible information',
    check: 'Loading, empty, and error states render visible text',
  },
  errorTolerance: {
    label: 'Error tolerance',
    check: 'A failure keeps prior input and offers a retry',
  },
  minimalEffort: {
    label: 'Minimal physical effort',
    check: 'The common action is one step from the landing surface',
  },
  sizeAndSpace: {
    label: 'Size and space',
    check: 'Interactive targets are at least 48px in both directions',
  },
} as const

export const FEEDBACK_STATES = {
  idle: { announcement: 'Ready' },
  loading: { announcement: 'Loading' },
  success: { announcement: 'Done' },
  error: { announcement: 'Action failed' },
} as const

export const TARGET_MIN = carbonTokens.layout.control

export type InteractionDimension = keyof typeof INTERACTION_DIMENSIONS
export type UniversalDesignRule = keyof typeof UNIVERSAL_DESIGN
export type FeedbackState = keyof typeof FEEDBACK_STATES
