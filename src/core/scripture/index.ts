import { FullBibleAdapter } from './adapters/fullBibleAdapter';
import type { ScriptureRepository } from './repository';

let activeRepository: ScriptureRepository = new FullBibleAdapter();

export function getScriptureRepository(): ScriptureRepository {
  return activeRepository;
}

/**
 * Swap the active Scripture data source (e.g., offline-only or custom Bible API adapter)
 * without modifying any UI component.
 */
export function setScriptureRepository(repo: ScriptureRepository): void {
  activeRepository = repo;
}

export type { ChapterData, ScriptureRepository, ScriptureSearchHit } from './repository';
