import type { Profile, Subscription, Term } from '../api/client';

export type AccessKind = 'blocked' | 'trial' | 'subscribed' | 'expired';

export interface TermAccessInfo {
  termId: string;
  termName: string;
  hasAccess: boolean;
  via: 'trial' | 'subscription' | 'none';
  subscriptionEndsAt: string | null;
}

export interface ComputedAccessState {
  kind: AccessKind;
  isBlocked: boolean;
  isTrialActive: boolean;
  trialDaysRemaining: number;
  trialEndsAt: string;
  activeSubscriptions: Subscription[];
  termAccessMap: Record<string, TermAccessInfo>;
  statusBadgeText: string;
}

export function computeRemainingTrialDays(trialEndsAtIso: string, nowMs: number): number {
  const endMs = new Date(trialEndsAtIso).getTime();
  if (Number.isNaN(endMs) || endMs <= nowMs) return 0;
  return Math.max(1, Math.ceil((endMs - nowMs) / 86_400_000));
}

export function computeAccessState(
  profile: Profile,
  subscriptions: Subscription[],
  terms: Term[],
  nowMs: number = Date.now()
): ComputedAccessState {
  const isBlocked = profile.is_blocked;
  const trialEndMs = new Date(profile.trial_ends_at).getTime();
  const isTrialActive = !isBlocked && !Number.isNaN(trialEndMs) && trialEndMs > nowMs;
  const trialDaysRemaining = isBlocked ? 0 : computeRemainingTrialDays(profile.trial_ends_at, nowMs);

  const activeSubscriptions = isBlocked
    ? []
    : subscriptions.filter((sub) => {
        if (sub.status !== 'active') return false;
        if (sub.track_id !== profile.track_id) return false;
        const startMs = new Date(sub.starts_at).getTime();
        const endMs = new Date(sub.ends_at).getTime();
        return !Number.isNaN(startMs) && !Number.isNaN(endMs) && startMs <= nowMs && nowMs < endMs;
      });

  const termAccessMap: Record<string, TermAccessInfo> = {};
  for (const term of terms) {
    const matchingSub = activeSubscriptions.find((s) => s.term_id === term.id) ?? null;
    if (isBlocked) {
      termAccessMap[term.id] = {
        termId: term.id,
        termName: term.name_ar,
        hasAccess: false,
        via: 'none',
        subscriptionEndsAt: null,
      };
    } else if (isTrialActive) {
      termAccessMap[term.id] = {
        termId: term.id,
        termName: term.name_ar,
        hasAccess: true,
        via: 'trial',
        subscriptionEndsAt: matchingSub?.ends_at ?? null,
      };
    } else if (matchingSub) {
      termAccessMap[term.id] = {
        termId: term.id,
        termName: term.name_ar,
        hasAccess: true,
        via: 'subscription',
        subscriptionEndsAt: matchingSub.ends_at,
      };
    } else {
      termAccessMap[term.id] = {
        termId: term.id,
        termName: term.name_ar,
        hasAccess: false,
        via: 'none',
        subscriptionEndsAt: null,
      };
    }
  }

  let kind: AccessKind;
  let statusBadgeText: string;

  if (isBlocked) {
    kind = 'blocked';
    statusBadgeText = 'الحساب موقوف';
  } else if (isTrialActive) {
    kind = 'trial';
    statusBadgeText = `تجربة مجانية — باقٍ ${trialDaysRemaining} يوم`;
  } else if (activeSubscriptions.length > 0) {
    kind = 'subscribed';
    const firstSub = activeSubscriptions[0];
    const matchingTerm = terms.find((t) => t.id === firstSub.term_id);
    const termLabel = matchingTerm?.name_ar ?? 'الترم';
    const endsDateFormatted = new Date(firstSub.ends_at).toLocaleDateString('en-GB');
    statusBadgeText = `مشترك — ${termLabel} حتى ${endsDateFormatted}`;
  } else {
    kind = 'expired';
    statusBadgeText = 'اشتراكك منتهي';
  }

  return {
    kind,
    isBlocked,
    isTrialActive,
    trialDaysRemaining,
    trialEndsAt: profile.trial_ends_at,
    activeSubscriptions,
    termAccessMap,
    statusBadgeText,
  };
}

export function hasTermAccess(
  access: ComputedAccessState,
  termId: string
): boolean {
  if (access.isBlocked) return false;
  return access.termAccessMap[termId]?.hasAccess ?? false;
}
