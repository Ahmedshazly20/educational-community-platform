import { AnswerQueue } from '../../src/lib/answer-queue';
import { MemoryStorage } from '../../src/lib/storage';

describe('AnswerQueue (Offline Queue & Auto-flush)', () => {
  let storage: MemoryStorage;
  let queue: AnswerQueue;

  beforeEach(() => {
    storage = new MemoryStorage();
    queue = new AnswerQueue(storage);
  });

  it('enqueues answers and retrieves them in FIFO order', async () => {
    await queue.enqueue({
      attemptId: 'att-1',
      questionId: 'q-1',
      optionId: 'opt-a',
      text: null,
    });

    await queue.enqueue({
      attemptId: 'att-1',
      questionId: 'q-2',
      optionId: null,
      text: 'إجابة مقالية',
    });

    const items = await queue.list('att-1');
    expect(items.length).toBe(2);
    expect(items[0].questionId).toBe('q-1');
    expect(items[1].questionId).toBe('q-2');
  });

  it('G8 / Last-write-wins: updating an answer replaces the previous value for that question', async () => {
    await queue.enqueue({
      attemptId: 'att-1',
      questionId: 'q-1',
      optionId: 'opt-a',
      text: null,
    });

    // Student changes their mind to opt-b
    await queue.enqueue({
      attemptId: 'att-1',
      questionId: 'q-1',
      optionId: 'opt-b',
      text: null,
    });

    const items = await queue.list('att-1');
    expect(items.length).toBe(1);
    expect(items[0].optionId).toBe('opt-b');
  });

  it('G19: flushes answers in order and clears successfully sent items', async () => {
    await queue.enqueue({ attemptId: 'att-1', questionId: 'q-1', optionId: 'opt-a', text: null });
    await queue.enqueue({ attemptId: 'att-1', questionId: 'q-2', optionId: 'opt-b', text: null });
    await queue.enqueue({ attemptId: 'att-1', questionId: 'q-3', optionId: null, text: 'essay' });

    const sent: string[] = [];
    const result = await queue.flush('att-1', async (entry) => {
      sent.push(entry.questionId);
    });

    expect(result.flushed).toBe(3);
    expect(result.failed).toBeNull();
    expect(sent).toEqual(['q-1', 'q-2', 'q-3']);

    const remaining = await queue.list('att-1');
    expect(remaining.length).toBe(0);
  });

  it('halts flushing on the first network failure and retains unsubmitted answers', async () => {
    await queue.enqueue({ attemptId: 'att-1', questionId: 'q-1', optionId: 'opt-a', text: null });
    await queue.enqueue({ attemptId: 'att-1', questionId: 'q-2', optionId: 'opt-b', text: null });
    await queue.enqueue({ attemptId: 'att-1', questionId: 'q-3', optionId: 'opt-c', text: null });

    const sent: string[] = [];
    const result = await queue.flush('att-1', async (entry) => {
      if (entry.questionId === 'q-2') {
        throw new Error('Network error');
      }
      sent.push(entry.questionId);
    });

    expect(result.flushed).toBe(1);
    expect(result.failed?.questionId).toBe('q-2');
    expect(sent).toEqual(['q-1']);

    const remaining = await queue.list('att-1');
    expect(remaining.length).toBe(2);
    expect(remaining[0].questionId).toBe('q-2');
    expect(remaining[1].questionId).toBe('q-3');
  });
});
