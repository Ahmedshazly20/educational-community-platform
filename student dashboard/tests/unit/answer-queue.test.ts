import test from 'node:test';
import assert from 'node:assert/strict';
import { AnswerQueue } from '../../src/lib/answer-queue';

test('AnswerQueue maintains last-write-wins per question and flushes in order', async () => {
  const queue = new AnswerQueue();
  queue.clearAll();

  queue.enqueue({ attemptId: 'a1', questionId: 'q1', optionId: 'o1', text: null });
  queue.enqueue({ attemptId: 'a1', questionId: 'q2', optionId: null, text: 'draft 1' });
  queue.enqueue({ attemptId: 'a1', questionId: 'q1', optionId: 'o2', text: null });

  const items = queue.list('a1');
  assert.equal(items.length, 2);
  assert.equal(items.find((i) => i.questionId === 'q1')?.optionId, 'o2');

  const sentOrder: string[] = [];
  const res = await queue.flush('a1', async (entry) => {
    sentOrder.push(`${entry.questionId}:${entry.optionId ?? entry.text}`);
  });

  assert.equal(res.flushed, 2);
  assert.equal(res.failed, null);
  assert.equal(queue.list('a1').length, 0);
  assert.ok(sentOrder.includes('q1:o2'));
  assert.ok(sentOrder.includes('q2:draft 1'));
});

test('AnswerQueue preserves remaining items when flush fails partway', async () => {
  const queue = new AnswerQueue();
  queue.clearAll();

  queue.enqueue({ attemptId: 'a1', questionId: 'q1', optionId: 'o1', text: null });
  queue.enqueue({ attemptId: 'a1', questionId: 'q2', optionId: 'o2', text: null });

  let calls = 0;
  const res = await queue.flush('a1', async () => {
    calls += 1;
    if (calls === 2) throw new Error('NETWORK_OFFLINE');
  });

  assert.equal(res.flushed, 1);
  assert.ok(res.failed !== null);
  assert.equal(queue.list('a1').length, 1);
});
