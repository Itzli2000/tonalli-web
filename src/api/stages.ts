import type { components } from './contract';
import { apiUrl, errorFrom, withSession } from './http';

/** A stage of the user: a stretch of days with a name, such as a deficit. */
export type Stage = components['schemas']['StageDto'];
/** A new stage. Its end and note can be left out. */
export type NewStage = Omit<components['schemas']['PostStageDto'], 'closeStageId'>;
/** Only the fields that change. */
export type StagePatch = components['schemas']['PatchStageDto'];

const asJson = (method: string, body: unknown): RequestInit => ({
  ...withSession,
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
const stageUrl = (id: string, baseUrl: string) => `${baseUrl}/stages/${encodeURIComponent(id)}`;

/** Newest first. */
export async function getStages(baseUrl = apiUrl): Promise<Stage[]> {
  const res = await fetch(`${baseUrl}/stages`, withSession);
  if (!res.ok) throw await errorFrom(res);
  return ((await res.json()) as components['schemas']['StagesDto']).stages;
}

/**
 * With `closeStageId`, the API ends that open stage the day before this one starts, in the same step.
 * Without it, JSON leaves the field out.
 */
export async function createStage(input: NewStage, closeStageId?: string, baseUrl = apiUrl): Promise<Stage> {
  const res = await fetch(`${baseUrl}/stages`, asJson('POST', { ...input, closeStageId }));
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as Stage;
}

export async function updateStage(id: string, patch: StagePatch, baseUrl = apiUrl): Promise<Stage> {
  const res = await fetch(stageUrl(id, baseUrl), asJson('PATCH', patch));
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as Stage;
}

/** The API answers 204, without a body. */
export async function deleteStage(id: string, baseUrl = apiUrl): Promise<void> {
  const res = await fetch(stageUrl(id, baseUrl), { ...withSession, method: 'DELETE' });
  if (!res.ok) throw await errorFrom(res);
}
