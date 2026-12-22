import { LocalPublicDomainAdapter } from './adapters/localPublicDomainAdapter';
import type { ScriptureRepository } from './repository';

let activeRepository: ScriptureRepository = new LocalPublicDomainAdapter();

export function getScriptureRepository(): ScriptureRepository {
  return activeRepository;
}

/**
 * Swap the active Scripture data source (e.g., full 66-book IndexedDB or open API adapter)
 * without modifying any UI component.
 */
export function setScriptureRepository(repo: ScriptureRepository): void {
  activeRepository = repo;
}

export type { ChapterData, ScriptureRepository, ScriptureSearchHit } from './repository';
