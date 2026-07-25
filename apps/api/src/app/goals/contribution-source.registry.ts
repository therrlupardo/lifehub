import { Inject, Injectable } from '@nestjs/common';
import {
  CONTRIBUTION_SOURCES,
  type ContributionSource,
} from './contribution-source';

/** Strategy registry, indexed by `key`. One goal = one source. */
@Injectable()
export class ContributionSourceRegistry {
  private readonly byKey = new Map<string, ContributionSource>();

  constructor(
    @Inject(CONTRIBUTION_SOURCES) sources: ContributionSource[],
  ) {
    for (const source of sources) {
      this.byKey.set(source.key, source);
    }
  }

  has(key: string): boolean {
    return this.byKey.has(key);
  }

  get(key: string): ContributionSource {
    const source = this.byKey.get(key);
    if (!source) {
      throw new Error(`Unknown contribution source: ${key}`);
    }
    return source;
  }
}
