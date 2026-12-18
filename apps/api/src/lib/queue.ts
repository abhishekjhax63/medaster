import { env } from '../env.js';
import { logger } from './logger.js';

export interface Job<T = unknown> {
  name: string;
  data: T;
  attempts?: number;
}

type Handler = (job: Job) => Promise<void>;

interface QueueDriver {
  readonly name: string;
  enqueue(job: Job): Promise<void>;
  register(name: string, handler: Handler): void;
  start(): Promise<void>;
  stop(): Promise<void>;
}

/**
 * In-process queue — the default driver. Guarantees background work (SMS
 * dispatch, delivery-status polling) runs without requiring Redis, so the
 * platform is fully functional in local/dev environments.
 */
class MemoryQueueDriver implements QueueDriver {
  readonly name = 'memory';
  private readonly handlers = new Map<string, Handler>();
  private readonly pending: Job[] = [];
  private running = false;
  private scheduled = false;

  register(name: string, handler: Handler) {
    this.handlers.set(name, handler);
  }

  async enqueue(job: Job) {
    this.pending.push({ attempts: 0, ...job });
    this.schedule();
  }

  private schedule() {
    if (this.scheduled) return;
    this.scheduled = true;
    setImmediate(() => void this.drain());
  }

  private async drain() {
    this.scheduled = false;
    if (this.running) return;
    this.running = true;
    try {
      while (this.pending.length > 0) {
        const job = this.pending.shift()!;
        const handler = this.handlers.get(job.name);
        if (!handler) continue;
        try {
          await handler(job);
        } catch (error) {
          const attempts = (job.attempts ?? 0) + 1;
          logger.warn('Queue job failed', { name: job.name, attempts, error: String(error) });
          if (attempts < 3) {
            this.pending.push({ ...job, attempts });
          }
        }
      }
    } finally {
      this.running = false;
    }
  }

  async start() {
    logger.info('Queue driver started', { driver: this.name });
  }

  async stop() {
    this.pending.length = 0;
  }
}

/**
 * BullMQ driver — activated automatically when REDIS_URL is configured.
 * Packages are optional dependencies and loaded lazily so the API boots even
 * when Redis is unavailable.
 */
class BullQueueDriver implements QueueDriver {
  readonly name = 'bullmq';
  private handlers = new Map<string, Handler>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private queue: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private worker: any;

  register(name: string, handler: Handler) {
    this.handlers.set(name, handler);
  }

  async start() {
    const { Queue, Worker } = await import('bullmq');
    const connection = { url: env.redisUrl };
    this.queue = new Queue('meda', { connection });
    this.worker = new Worker(
      'meda',
      async (job: { name: string; data: unknown; attemptsMade: number }) => {
        const handler = this.handlers.get(job.name);
        if (!handler) return;
        await handler({ name: job.name, data: job.data, attempts: job.attemptsMade });
      },
      { connection },
    );
    this.worker.on('failed', (job: { name?: string } | undefined, err: Error) => {
      logger.warn('BullMQ job failed', { name: job?.name, error: err.message });
    });
    logger.info('Queue driver started', { driver: this.name });
  }

  async enqueue(job: Job) {
    await this.queue.add(job.name, job.data, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 3000 },
      removeOnComplete: 500,
      removeOnFail: 500,
    });
  }

  async stop() {
    await this.worker?.close();
    await this.queue?.close();
  }
}

const driver: QueueDriver = env.redisUrl ? new BullQueueDriver() : new MemoryQueueDriver();

export const queue = {
  driver: driver.name,
  register: (name: string, handler: Handler) => driver.register(name, handler),
  enqueue: (name: string, data: unknown) => driver.enqueue({ name, data }),
  start: () => driver.start(),
  stop: () => driver.stop(),
};

export const JOB_NAMES = {
  DISPATCH_EMERGENCY_SMS: 'emergency.dispatchSms',
  RETRY_SMS_DELIVERY: 'emergency.retryDelivery',
  SEND_PUSH_NOTIFICATION: 'notifications.push',
  SEND_BLOOD_REQUEST_FANOUT: 'bloodbank.fanoutRequest',
  EXPIRE_INVENTORY: 'bloodbank.expireInventory',
} as const;
