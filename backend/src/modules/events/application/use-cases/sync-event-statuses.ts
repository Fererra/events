import type { IUnitOfWork } from '../../../../shared/application/unit-of-work.js';
import type { IEventLifecycleRepository } from '../ports/event-lifecycle-repository.js';

export interface SyncEventStatusesResult {
  [key: string]: unknown;
  finished: number;
  failed: number;
}

export interface Clock {
  now(): Date;
}

/**
 * Command (background): moves ACTIVE events whose end time has passed to FINISHED.
 * Idempotent — a second run finds nothing to do.
 *
 * Selection (`FOR UPDATE SKIP LOCKED`) and saving happen in ONE transaction, so the
 * row locks are held until COMMIT and a concurrent admin cancel cannot be
 * overwritten (BUG-07). A domain error on one event (rejected transition) is
 * counted as failed and does not block the others.
 */
export class SyncEventStatusesUseCase {
  constructor(
    private readonly events: IEventLifecycleRepository,
    private readonly uow: IUnitOfWork,
    private readonly clock: Clock = { now: () => new Date() },
  ) {}

  async execute(): Promise<SyncEventStatusesResult> {
    const now = this.clock.now();

    return this.uow.run(async () => {
      const candidates = await this.events.findActiveEndedBefore(now); // locked until COMMIT

      let finished = 0;
      let failed = 0;
      for (const candidate of candidates) {
        try {
          candidate.finish(now); // pure domain check, no DB side effects on failure
        } catch {
          failed++;
          continue;
        }
        await this.events.save(candidate);
        finished++;
      }
      return { finished, failed };
    });
  }
}
