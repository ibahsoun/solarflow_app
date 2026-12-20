import { Injectable } from "@nestjs/common";

/**
 * Minimal in-process job queue: serializes work so PDF renders run one-at-a-time
 * off the request flow and can't spawn parallel Chromium instances. A production
 * deployment would back this with BullMQ/Redis and a separate worker process —
 * the interface (enqueue → Promise<result>) stays the same.
 */
@Injectable()
export class PdfQueueService {
  private tail: Promise<unknown> = Promise.resolve();

  enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = this.tail.then(job, job);
    // Keep the chain alive even if a job rejects.
    this.tail = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }
}
