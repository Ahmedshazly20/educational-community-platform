import test from 'node:test';
import assert from 'node:assert/strict';
import { AppError, getErrorMessage, normalizeError } from '../../src/lib/errors';

test('normalizeError maps all domain codes to Arabic messages', () => {
  const codes = [
    'UNAUTHENTICATED',
    'NOT_ALLOWED',
    'NOT_A_STUDENT',
    'ACCOUNT_BLOCKED',
    'SESSION_REPLACED',
    'NO_ACTIVE_SUBSCRIPTION',
    'NOT_IN_AUDIENCE',
    'NOT_STARTED',
    'ENTRY_CLOSED',
    'ALREADY_SUBMITTED',
    'ATTEMPT_CLOSED',
    'ATTEMPT_NOT_FOUND',
    'TIME_UP',
    'QUESTION_NOT_FOUND',
    'OPTION_NOT_FOUND',
    'INVALID_ANSWER',
    'PENDING_REQUEST_EXISTS',
    'ALREADY_SUBSCRIBED',
    'NO_PLAN_FOR_TRACK_TERM',
    'INVALID_PROOF_PATH',
    'FILE_TOO_LARGE',
    'FILE_TYPE_NOT_ALLOWED',
  ] as const;

  for (const code of codes) {
    const err = normalizeError(new AppError(code));
    assert.equal(err.code, code);
    assert.ok(err.message.length > 0);
    assert.equal(err.message, getErrorMessage(code));
  }
});

test('normalizeError maps PostgREST and Auth error patterns', () => {
  assert.equal(normalizeError({ code: '42501', message: 'rls' }).code, 'NOT_ALLOWED');
  assert.equal(normalizeError({ code: '23505', message: 'dup' }).code, 'DUPLICATE');
  assert.equal(normalizeError({ code: '42703', message: 'col' }).code, 'SCHEMA_MISMATCH');
  assert.equal(normalizeError({ code: '42P01', message: 'tbl' }).code, 'SCHEMA_MISMATCH');
  assert.equal(
    normalizeError({ message: 'Invalid login credentials' }).code,
    'INVALID_CREDENTIALS'
  );
  assert.equal(
    normalizeError({ message: 'User already registered' }).code,
    'USER_ALREADY_REGISTERED'
  );
  assert.equal(
    normalizeError({ message: 'Database error saving new user' }).code,
    'TRIGGER_SIGNUP_ERROR'
  );
  assert.equal(normalizeError({ status: 429, message: 'Too many' }).code, 'RATE_LIMITED');
});

test('normalizeError returns UNKNOWN with rawCode for unknown failures', () => {
  const err = normalizeError({ code: 'XYZ99', message: 'boom' });
  assert.equal(err.code, 'UNKNOWN');
  assert.equal(err.rawCode, 'XYZ99');
  assert.equal(err.message, 'حدث خطأ غير متوقع.');
});
