import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDeviceId,
  isValidEgyptPhone,
  normalizeDigits,
  sanitizeNextPath,
} from '../../src/lib/device';
import { signupSchema } from '../../src/data/client';

test('normalizeDigits converts Arabic-Indic numerals and validates Egyptian phones', () => {
  assert.equal(normalizeDigits('٠١٠١٢٣٤٥٦٧٨'), '01012345678');
  assert.equal(isValidEgyptPhone('٠١٠١٢٣٤٥٦٧٨'), true);
  assert.equal(isValidEgyptPhone('01598765432'), true);
  assert.equal(isValidEgyptPhone('01912345678'), false);
  assert.equal(isValidEgyptPhone('010123'), false);
});

test('sanitizeNextPath prevents open redirects', () => {
  assert.equal(sanitizeNextPath('/app/courses'), '/app/courses');
  assert.equal(sanitizeNextPath('/app/exams/e1?tab=1'), '/app/exams/e1?tab=1');
  assert.equal(sanitizeNextPath('https://evil.com/phish'), '/app');
  assert.equal(sanitizeNextPath('//evil.com'), '/app');
  assert.equal(sanitizeNextPath('/login'), '/app');
});

test('getDeviceId falls back to in-memory UUID when storage is absent', () => {
  const id1 = getDeviceId();
  const id2 = getDeviceId();
  assert.ok(id1.length >= 16);
  assert.equal(id1, id2);
});

test('signupSchema validates required fields and password match', () => {
  const bad = signupSchema.safeParse({
    full_name: 'أب',
    phone: '01900000000',
    password: '123',
    confirm_password: '456',
    governorate_id: '',
    track_id: '',
    accept_terms: false,
  });
  assert.equal(bad.success, false);

  const good = signupSchema.safeParse({
    full_name: 'سلمى أحمد محمود',
    phone: '٠١٠١٢٣٤٥٦٧٨',
    password: 'Password123',
    confirm_password: 'Password123',
    governorate_id: 'gov-giza',
    administration_id: '',
    track_id: 'track-sci',
    guardian_phone: '',
    accept_terms: true,
  });
  assert.equal(good.success, true);
  if (good.success) {
    assert.equal(good.data.phone, '01012345678');
  }
});
