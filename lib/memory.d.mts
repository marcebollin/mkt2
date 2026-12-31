export type MemoryEntry = { id: string; title: string; body: string }
export const maxRecord: number
export const projectSlug: RegExp
export function relevant(scope: string, chosen: string[]): boolean
export function sameEvidence(a: string, b: string): boolean
export function projectGuide(project: string): string
export function dir(path: string): string
export function read(path: string, limit?: number): string
export function writeOnce(path: string, text: string, limit?: number): void
export function initialize(root: string, project: string): void
export class Memory {
  readonly root: string
  readonly project: string
  constructor(projectRoot: string)
  ids(): string[]
  get(id: string): MemoryEntry
  add(id: string, title: string, body: string): void
  orderedObservations(ids: string[]): string[]
  recent(ordered: string[], chosen: string[]): string[]
  context(role: string, chosen?: string[], limit?: number): string
  saveObservations(reports: MemoryEntry[]): MemoryEntry[]
}
