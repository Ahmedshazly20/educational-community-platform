import type { KeyValueStorage } from './storage';
import { MemoryStorage } from './storage';

export interface QueuedAnswer {
  attemptId: string;
  questionId: string;
  optionId: string | null;
  text: string | null;
  updatedAt: number;
}

const STORAGE_KEY = 'thanaweya_exam_answer_queue';

export class AnswerQueue {
  private storage: KeyValueStorage;
  private memoryFallback: QueuedAnswer[] = [];

  constructor(storage?: KeyValueStorage) {
    this.storage = storage ?? new MemoryStorage();
  }

  private async read(): Promise<QueuedAnswer[]> {
    try {
      const raw = await this.storage.getItem(STORAGE_KEY);
      if (!raw) return [...this.memoryFallback];
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item): item is QueuedAnswer =>
            typeof item === 'object' &&
            item !== null &&
            typeof item.attemptId === 'string' &&
            typeof item.questionId === 'string'
        );
      }
    } catch {
      // Fallback to memory
    }
    return [...this.memoryFallback];
  }

  private async write(items: QueuedAnswer[]): Promise<void> {
    this.memoryFallback = [...items];
    try {
      if (items.length === 0) {
        await this.storage.removeItem(STORAGE_KEY);
      } else {
        await this.storage.setItem(STORAGE_KEY, JSON.stringify(items));
      }
    } catch {
      // Persistence error handled gracefully
    }
  }

  /**
   * Enqueues an answer.
   * Last-write-wins: replaces any previous entry for (attemptId, questionId).
   */
  async enqueue(entry: Omit<QueuedAnswer, 'updatedAt'>): Promise<void> {
    const items = await this.read();
    const filtered = items.filter(
      (i) => !(i.attemptId === entry.attemptId && i.questionId === entry.questionId)
    );
    filtered.push({
      ...entry,
      updatedAt: Date.now(),
    });
    await this.write(filtered);
  }

  async list(attemptId?: string): Promise<QueuedAnswer[]> {
    const all = await this.read();
    all.sort((a, b) => a.updatedAt - b.updatedAt);
    return attemptId ? all.filter((i) => i.attemptId === attemptId) : all;
  }

  async remove(attemptId: string, questionId: string): Promise<void> {
    const items = await this.read();
    const next = items.filter(
      (i) => !(i.attemptId === attemptId && i.questionId === questionId)
    );
    await this.write(next);
  }

  async clearAttempt(attemptId: string): Promise<void> {
    const items = await this.read();
    const next = items.filter((i) => i.attemptId !== attemptId);
    await this.write(next);
  }

  async clearAll(): Promise<void> {
    await this.write([]);
  }

  /**
   * Flushes queued answers in FIFO order.
   * On failure, stops and returns flushed count plus the failing item.
   */
  async flush(
    attemptId: string,
    sender: (entry: QueuedAnswer) => Promise<void>
  ): Promise<{ flushed: number; failed: QueuedAnswer | null; error?: unknown }> {
    const pending = await this.list(attemptId);
    let flushed = 0;
    for (const item of pending) {
      try {
        await sender(item);
        await this.remove(item.attemptId, item.questionId);
        flushed += 1;
      } catch (error) {
        return { flushed, failed: item, error };
      }
    }
    return { flushed, failed: null };
  }
}
