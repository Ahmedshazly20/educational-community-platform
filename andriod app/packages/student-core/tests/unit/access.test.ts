import { computeAccessState, hasTermAccess } from '../../src/lib/access';
import type { Profile, Subscription, Term } from '../../src/api/client';

describe('Access State Computation (C1 - C9)', () => {
  const baseNowMs = 1700000000000;
  const days = (d: number) => new Date(baseNowMs + d * 86_400_000).toISOString();

  const mockTerms: Term[] = [
    { id: 'term-1', name_ar: 'الترم الأول', sort_order: 1, access_ends_at: days(100) },
    { id: 'term-2', name_ar: 'الترم الثاني', sort_order: 2, access_ends_at: days(200) },
  ];

  const baseProfile: Profile = {
    id: 's1',
    phone: '01011111111',
    full_name: 'طالب تجريبي',
    guardian_phone: null,
    governorate_id: 'gov-cairo',
    administration_id: null,
    track_id: 'track-sci',
    is_blocked: false,
    trial_ends_at: days(15),
    created_at: days(-15),
  };

  it('C1: active trial grants access to all terms and displays days remaining', () => {
    const access = computeAccessState(baseProfile, [], mockTerms, baseNowMs);
    expect(access.kind).toBe('trial');
    expect(access.isTrialActive).toBe(true);
    expect(access.trialDaysRemaining).toBe(15);
    expect(hasTermAccess(access, 'term-1')).toBe(true);
    expect(hasTermAccess(access, 'term-2')).toBe(true);
    expect(access.statusBadgeText).toContain('تجربة مجانية — باقٍ 15 يوم');
  });

  it('C2 & C8: expired trial with no subscriptions locks all terms', () => {
    const expiredProfile = { ...baseProfile, trial_ends_at: days(-1) };
    const access = computeAccessState(expiredProfile, [], mockTerms, baseNowMs);
    expect(access.kind).toBe('expired');
    expect(access.isTrialActive).toBe(false);
    expect(hasTermAccess(access, 'term-1')).toBe(false);
    expect(hasTermAccess(access, 'term-2')).toBe(false);
    expect(access.statusBadgeText).toBe('اشتراكك منتهي');
  });

  it('C5: blocked profile has all terms locked and shows blocked badge', () => {
    const blockedProfile = { ...baseProfile, is_blocked: true };
    const access = computeAccessState(blockedProfile, [], mockTerms, baseNowMs);
    expect(access.kind).toBe('blocked');
    expect(access.isBlocked).toBe(true);
    expect(hasTermAccess(access, 'term-1')).toBe(false);
    expect(hasTermAccess(access, 'term-2')).toBe(false);
    expect(access.statusBadgeText).toBe('الحساب موقوف');
  });

  it('C6: student with active subscription for term 1 has term 1 open and term 2 locked', () => {
    const expiredProfile = { ...baseProfile, trial_ends_at: days(-5) };
    const subTerm1: Subscription = {
      id: 'sub-1',
      student_id: 's1',
      track_id: 'track-sci',
      term_id: 'term-1',
      status: 'active',
      starts_at: days(-10),
      ends_at: days(90),
      created_at: days(-10),
    };

    const access = computeAccessState(expiredProfile, [subTerm1], mockTerms, baseNowMs);
    expect(access.kind).toBe('subscribed');
    expect(hasTermAccess(access, 'term-1')).toBe(true);
    expect(hasTermAccess(access, 'term-2')).toBe(false);
    expect(access.termAccessMap['term-1'].via).toBe('subscription');
    expect(access.termAccessMap['term-2'].via).toBe('none');
    expect(access.statusBadgeText).toContain('مشترك — الترم الأول');
  });

  it('ignores subscriptions for a different track', () => {
    const expiredProfile = { ...baseProfile, trial_ends_at: days(-5) };
    const artsSub: Subscription = {
      id: 'sub-arts',
      student_id: 's1',
      track_id: 'track-arts', // Student is track-sci
      term_id: 'term-1',
      status: 'active',
      starts_at: days(-10),
      ends_at: days(90),
      created_at: days(-10),
    };

    const access = computeAccessState(expiredProfile, [artsSub], mockTerms, baseNowMs);
    expect(access.kind).toBe('expired');
    expect(hasTermAccess(access, 'term-1')).toBe(false);
  });
});
