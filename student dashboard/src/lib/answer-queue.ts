export interface QueuedAnswer {
  attemptId: string;
  questionId: string;
  optionId: string | null;
  text: string | null;
  updatedAt: number;
}

const STORAGE_KEY = 'thanaweya_answer_queue';

export class AnswerQueue {
  private memoryQueue: QueuedAnswer[] = [];

  private read(): QueuedAnswer[] {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return parsed.filter(
            (item): item is QueuedAnswer =>
              typeof item === 'object' &&
              item !== null &&
              typeof (item as QueuedAnswer).attemptId === 'string' &&
              typeof (item as QueuedAnswer).questionId === 'string'
          );
        }
      }
    } catch {
      // Fall back to memory queue
    }
    return [...this.memoryQueue];
  }

  private write(items: QueuedAnswer[]): void {
    this.memoryQueue = [...items];
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        if (items.length === 0) {
          window.localStorage.removeItem(STORAGE_KEY);
        } else {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
        }
      }
    } catch {
      // Ignore storage quota/access errors
    }
  }

  enqueue(entry: Omit<QueuedAnswer, 'updatedAt'>): void {
    const items = this.read();
    const filtered = items.filter(
      (i) => !(i.attemptId === entry.attemptId && i.questionId === entry.questionId)
    );
    filtered.push({
      ...entry,
      updatedAt: Date.now(),
    });
    this.write(filtered);
  }

  list(attemptId?: string): QueuedAnswer[] {
    const all = this.read().sort((a, b) => a.updatedAt - b.updatedAt);
    return attemptId ? all.filter((i) => i.attemptId === attemptId) : all;
  }

  remove(attemptId: string, questionId: string): void {
    const next = this.read().filter(
      (i) => !(i.attemptId === attemptId && i.questionId === questionId)
    );
    this.write(next);
  }

  clearAttempt(attemptId: string): void {
    const next = this.read().filter((i) => i.attemptId !== attemptId);
    this.write(next);
  }

  clearAll(): void {
    this.write([]);
  }

  async flush(
    attemptId: string,
    sender: (entry: QueuedAnswer) => Promise<void>
  ): Promise<{ flushed: number; failed: QueuedAnswer | null; error?: unknown }> {
    const pending = this.list(attemptId);
    let flushed = 0;
    for (const item of pending) {
      try {
        await sender(item);
        this.remove(item.attemptId, item.questionId);
        flushed += 1;
      } catch (error) {
        return { flushed, failed: item, error };
      }
    }
    return { flushed, failed: null };
  }
}

export const answerQueue = new AnswerQueue();
