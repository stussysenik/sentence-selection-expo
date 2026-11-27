import { and, desc, eq } from 'drizzle-orm'
import type {
  DecisionEvent,
  DeterminismManifest,
  EvidenceUnit,
  Pointer,
  SourceVersion,
} from '@repo/core'
import type { Db } from './client'
import { decisionTraces, evidenceSources, evidenceUnits } from './schema'

export type EvidenceRecord = {
  kind: string
  sourceId: string
  name: string
  text: string
  units: readonly EvidenceUnit[]
  version: SourceVersion
}

export type TraceRecord = {
  id: string
  label: string
  manifest: DeterminismManifest
  events: readonly DecisionEvent[]
  traceHash: string
}

function toUnit(row: {
  unitId: string
  sourceId: string
  text: string
  pointer: string
  version: string
}): EvidenceUnit {
  return {
    id: row.unitId,
    sourceId: row.sourceId,
    text: row.text,
    pointer: JSON.parse(row.pointer) as Pointer,
    version: JSON.parse(row.version) as SourceVersion,
  }
}

export async function saveEvidence(
  db: Db,
  tenantId: string,
  record: EvidenceRecord,
  now: number,
): Promise<void> {
  const key = `${tenantId}:${record.sourceId}`
  await db
    .insert(evidenceSources)
    .values({
      key,
      tenantId,
      sourceId: record.sourceId,
      name: record.name,
      kind: record.kind,
      text: record.text,
      contentHash: record.version.contentHash,
      parserVersion: record.version.parserVersion,
      capturedAt: record.version.capturedAt,
      createdAt: now,
    })
    .onConflictDoUpdate({
      target: evidenceSources.key,
      set: {
        name: record.name,
        text: record.text,
        contentHash: record.version.contentHash,
        parserVersion: record.version.parserVersion,
        capturedAt: record.version.capturedAt,
        createdAt: now,
      },
    })

  if (record.units.length === 0) return
  await db
    .insert(evidenceUnits)
    .values(
      record.units.map((unit) => ({
        id: `${tenantId}:${unit.id}`,
        unitId: unit.id,
        tenantId,
        sourceId: unit.sourceId,
        text: unit.text,
        pointer: JSON.stringify(unit.pointer),
        version: JSON.stringify(unit.version),
        createdAt: now,
      })),
    )
    .onConflictDoNothing()
}

export async function getUnit(
  db: Db,
  tenantId: string,
  id: string,
): Promise<EvidenceUnit | undefined> {
  const rows = await db
    .select()
    .from(evidenceUnits)
    .where(and(eq(evidenceUnits.tenantId, tenantId), eq(evidenceUnits.unitId, id)))
    .limit(1)
  const row = rows[0]
  return row ? toUnit(row) : undefined
}

export async function listUnits(
  db: Db,
  tenantId: string,
  sourceId?: string,
): Promise<EvidenceUnit[]> {
  const rows = sourceId
    ? await db
        .select()
        .from(evidenceUnits)
        .where(
          and(
            eq(evidenceUnits.tenantId, tenantId),
            eq(evidenceUnits.sourceId, sourceId),
          ),
        )
    : await db
        .select()
        .from(evidenceUnits)
        .where(eq(evidenceUnits.tenantId, tenantId))
  return rows.map(toUnit)
}

export async function listSources(
  db: Db,
  tenantId: string,
): Promise<
  { sourceId: string; name: string; kind: string; contentHash: string }[]
> {
  const rows = await db
    .select()
    .from(evidenceSources)
    .where(eq(evidenceSources.tenantId, tenantId))
    .orderBy(desc(evidenceSources.createdAt))
  return rows.map((row) => ({
    sourceId: row.sourceId,
    name: row.name,
    kind: row.kind,
    contentHash: row.contentHash,
  }))
}

export async function saveTrace(
  db: Db,
  tenantId: string,
  record: TraceRecord,
): Promise<void> {
  await db
    .insert(decisionTraces)
    .values({
      id: `${tenantId}:${record.id}`,
      tenantId,
      label: record.label,
      manifest: JSON.stringify(record.manifest),
      events: JSON.stringify(record.events),
      traceHash: record.traceHash,
      createdAt: Date.now(),
    })
    .onConflictDoNothing()
}

export async function getTrace(
  db: Db,
  tenantId: string,
  id: string,
): Promise<TraceRecord | undefined> {
  const rows = await db
    .select()
    .from(decisionTraces)
    .where(
      and(
        eq(decisionTraces.tenantId, tenantId),
        eq(decisionTraces.id, `${tenantId}:${id}`),
      ),
    )
    .limit(1)
  const row = rows[0]
  if (!row) return undefined
  return {
    id: row.id,
    label: row.label,
    manifest: JSON.parse(row.manifest) as DeterminismManifest,
    events: JSON.parse(row.events) as DecisionEvent[],
    traceHash: row.traceHash,
  }
}
