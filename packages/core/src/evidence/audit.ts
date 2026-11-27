/** Inverted path: draft → atomic claims → supported, unsupported or uncertain rows. */

import { splitSentences } from '../splitter'
import { terms } from '../text'
import { coverageReceipt, type CoverageReceipt } from './gates'
import { hashString, type EvidenceUnit } from './unit'

export type Claim = { id: string; text: string }

export type AuditStatus = 'supported' | 'unsupported' | 'uncertain'

export type AuditRow = {
  claimId: string
  text: string
  status: AuditStatus
  reason: string
  unitId?: string
  pointer?: string
}

export type AuditResult = {
  rows: AuditRow[]
  traceHash: string
  coverage: CoverageReceipt
}

const SUPPORT_THRESHOLD = 0.6

export function decomposeClaims(draft: string): Claim[] {
  return splitSentences(draft).map((span, index) => ({
    id: `claim-${index + 1}`,
    text: span.text,
  }))
}

function supportScore(claim: string, unit: string): number {
  const claimTerms = terms(claim)
  if (claimTerms.length === 0) return 0
  const unitTerms = new Set(terms(unit))
  const matched = claimTerms.filter((term) => unitTerms.has(term)).length
  return matched / claimTerms.length
}

export function auditDraft(
  draft: string,
  units: readonly EvidenceUnit[],
  scope = 'default',
): AuditResult {
  const claims = decomposeClaims(draft)
  const rows = claims.map((claim): AuditRow => {
    const hits = units
      .map((unit) => ({ unit, score: supportScore(claim.text, unit.text) }))
      .filter((hit) => hit.score >= SUPPORT_THRESHOLD)
      .sort((a, b) => b.score - a.score)

    if (hits.length === 0) {
      return {
        claimId: claim.id,
        text: claim.text,
        status: 'unsupported',
        reason: 'no-grounded-unit',
      }
    }
    return {
      claimId: claim.id,
      text: claim.text,
      status: hits.length === 1 ? 'supported' : 'uncertain',
      reason: hits.length === 1 ? 'one-grounded-unit' : 'multiple-grounded-units',
      unitId: hits[0]?.unit.id,
      pointer: hits[0] ? JSON.stringify(hits[0].unit.pointer) : undefined,
    }
  })

  return {
    rows,
    traceHash: hashString(JSON.stringify(rows)),
    coverage: coverageReceipt(
      scope,
      claims.map((claim) => claim.id),
      rows.filter((row) => row.status !== 'unsupported').map((row) => row.claimId),
    ),
  }
}
