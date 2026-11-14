// Build-time constants (design D11). ANSWER_SURFACE_V2 gates the v2 answer
// surface; default off. The owner flips it on the device review against the
// approved mocks; rollback is flipping it back — no migration either way.
export const ANSWER_SURFACE_V2 = false

// 10A pinned excerpt (owner pick): terminal fallback on the source page when
// the blocks endpoint AND the single raw in-document render both fail — the
// user still sees the byte-identical cited passage instead of an error.
// Default off like the v2 surface; rollback is flipping it back.
export const SOURCE_PINNED_EXCERPT = false
