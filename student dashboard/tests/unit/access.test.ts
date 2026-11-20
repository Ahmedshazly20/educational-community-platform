import test from 'node:test';
import assert from 'node:assert/strict';
import { computeAccessState, hasTermAccess } from '../../src/lib/access';
import type { Profile, Subscription, Term } from '../../src/data/client';

const BASE_NOW = new Date('2026-11-16T10:00:00Z').getTime();

const TERMS: Term[] = [
  { id: 'term-1', name_ar: 'الترم الأول', sort_order: 1, access_ends_at: null, is_active: true },
  { id: 'term-2', name_ar: 'الترم الثاني', sort_order: 2, access_ends_at: null, is_active: true },
];

const BASE_PROFILE: Profile = {
  id: 'u1',
  phone: '01011111111',
  full_name: 'سلمى أحمد',
  governorate_id: 'gov-giza',
  administration_id: null,
  track_id: 'track-sci',
  guardian_phone: null,
  trial_ends_at: new Date(BASE_NOW + 10 * 86_400_000).toISOString(),
  is_blocked: false,
  created_at: new Date(BASE_NOW - 5 * 86_400_000).toISOString(),
};

test('trial unlocks all terms and calculates remaining days', () => {
  const access = computeAccessState(BASE_PROFILE, [], TERMS, BASE_NOW);
  assert.equal(access.kind, 'trial');
  assert.equal(access.trialDaysRemaining, 10);
  assert.equal(hasTermAccess(access, 'term-1'), true);
  assert.equal(hasTermAccess(access, 'term-2'), true);
});

test('blocked overrides trial and subscriptions', () => {
  const blockedProfile = { ...BASE_PROFILE, is_blocked: true };
  const access = computeAccessState(blockedProfile, [], TERMS, BASE_NOW);
  assert.equal(access.kind, 'blocked');
  assert.equal(hasTermAccess(access, 'term-1'), false);
  assert.equal(hasTermAccess(access, 'term-2'), false);
});

test('subscribed student unlocks only subscribed term for own track', () => {
  const expiredTrialProfile = {
    ...BASE_PROFILE,
    trial_ends_at: new Date(BASE_NOW - 1000).toISOString(),
  };
  const subs: Subscription[] = [
    {
      id: 's1',
      student_id: 'u1',
      track_id: 'track-sci',
      term_id: 'term-1',
      status: 'active',
      starts_at: new Date(BASE_NOW - 86_400_000).toISOString(),
      ends_at: new Date(BASE_NOW + 60 * 86_400_000).toISOString(),
      created_at: new Date(BASE_NOW - 86_400_000).toISOString(),
    },
  ];
  const access = computeAccessState(expiredTrialProfile, subs, TERMS, BASE_NOW);
  assert.equal(access.kind, 'subscribed');
  assert.equal(hasTermAccess(access, 'term-1'), true);
  assert.equal(hasTermAccess(access, 'term-2'), false);
});

test('expired student has all terms locked', () => {
  const expiredProfile = {
    ...BASE_PROFILE,
    trial_ends_at: new Date(BASE_NOW - 1000).toISOString(),
  };
  const access = computeAccessState(expiredProfile, [], TERMS, BASE_NOW);
  assert.equal(access.kind, 'expired');
  assert.equal(hasTermAccess(access, 'term-1'), false);
  assert.equal(hasTermAccess(access, 'term-2'), false);
});
