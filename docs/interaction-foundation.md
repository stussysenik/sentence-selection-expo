# Interaction foundation (reference)

Role: reference — the IxDF definitions behind `packages/ui/src/foundation/interaction.ts`. The code constants are normative for tests; this file explains them. Source: [IxDF — What is Interaction Design?](https://ixdf.org/literature/topics/interaction-design) and [IxDF — The Seven Principles of Universal Design](https://ixdf.org/literature/article/the-seven-principles-of-universal-design).

## Five dimensions

| Dimension | IxDF definition | Repository rule |
|---|---|---|
| 1D Words | Labels are meaningful and simple; they inform without overwhelming | Chrome strings are a noun, a value, or a command of at most two words |
| 2D Visual representations | Images, typography, and icons supplement words | Monochrome surface carries the layout; colour marks state only |
| 3D Physical objects or space | Device, input, and surroundings shape the interaction | Both platforms use the 8pt rhythm and the same 48px target floor |
| 4D Time | Media changes over time; motion and sound give feedback | Motion uses mirrored Carbon durations and stops under reduced motion |
| 5D Behaviour | Mechanism and reaction form the dialogue | Every action changes a visible state and stays reversible |

## Seven principles of universal design

| Principle | Checkable rule |
|---|---|
| Equitable use | Every icon control carries a visible or spoken noun |
| Flexibility in use | Web controls are reachable by pointer and keyboard |
| Simple and intuitive use | The first meaningful action needs no instruction |
| Perceptible information | Loading, empty, and error states render visible text |
| Tolerance for error | A failure keeps prior input and offers a retry |
| Minimal physical effort | The common action is one step from the landing surface |
| Size and space for approach and use | Interactive targets are at least 48px in both directions |

## Feedback vocabulary

`FEEDBACK_STATES` is the closed set of states a control may announce: `idle` (Ready), `loading` (Loading), `success` (Done), `error` (Action failed). A new state is a change to the shared constant and its tests, never a per-screen string.

## Boundaries

- `TARGET_MIN` reads `carbonTokens.layout.control`; the 48px floor is not a second number to maintain.
- The constants describe interaction rules, not layout code. Component styling stays in Tamagui; web page layout stays in Uno CSS.
- Device verification (VoiceOver, Dynamic Type, reduced motion) remains an owner gate; these tests guard the code-side contract only.
