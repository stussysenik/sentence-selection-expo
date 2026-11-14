// Build-time constants (design D11). ANSWER_SURFACE_V2 gates the v2 answer
// surface; default off. The owner flips it on the device review against the
// approved mocks; rollback is flipping it back — no migration either way.
export const ANSWER_SURFACE_V2 = false
