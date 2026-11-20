import React, { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  BookOpen,
  CreditCard,
  FileCheck2,
  FileText,
  GraduationCap,
  Home,
  LogOut,
  Menu,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { useStudentApi } from '../../data/api-provider';
import { queryKeys } from '../../data/query-keys';
import {
  useAccessState,
  useLogout,
  useSessionContext,
  useSessionGuard,
  useSessionLockStore,
} from '../../features/auth/use-session';
import { AR } from '../../i18n/ar';
import { getSupportWhatsappUrl } from '../../lib/config';
import { Button, Card, ErrorBanner, PageLoader } from '../ui/Primitives';

function SessionReplacedDialog({ onConfirm }: { onConfirm: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    await onConfirm();
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="session-replaced-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
    >
      <Card className="w-full max-w-md shadow-xl">
        <h2 id="session-replaced-title" className="text-lg font-bold text-slate-900">
          {AR.auth.sessionReplacedTitle}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-700">
          {AR.auth.sessionReplacedBody}
        </p>
        <div className="mt-5 flex justify-end">
          <Button onClick={handleConfirm} loading={busy}>
            {AR.auth.sessionReplacedBtn}
          </Button>
        </div>
      </Card>
    </div>
  );
}

export function AppShell() {
  const api = useStudentApi();
  const location = useLocation();
  const sessionQuery = useSessionContext();
  const { access } = useAccessState();
  const logout = useLogout();
  const sessionReplaced = useSessionLockStore((s) => s.sessionReplaced);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const isExamAttemptRoute = /^\/app\/exams\/[^/]+\/attempt$/.test(location.pathname);

  const profile = sessionQuery.data?.profile ?? null;
  const isStaff = sessionQuery.data?.isStaffAccount ?? false;
  const isAuthenticatedStudent = Boolean(profile && !profile.is_blocked);

  useSessionGuard(Boolean(profile));

  const unreadQuery = useQuery({
    queryKey: queryKeys.unreadNotificationsCount,
    queryFn: () => api.getUnreadNotificationsCount(),
    enabled: Boolean(profile),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  const reportsQuery = useQuery({
    queryKey: queryKeys.yearEndReports,
    queryFn: () => api.getYearEndReports(),
    enabled: Boolean(profile),
    staleTime: 120_000,
  });

  useEffect(() => {
    setAccountMenuOpen(false);
    setMobileMoreOpen(false);
  }, [location.pathname]);

  if (sessionQuery.isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8">
        <PageLoader />
      </div>
    );
  }

  if (sessionQuery.isError) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <ErrorBanner error={sessionQuery.error} onRetry={() => void sessionQuery.refetch()} />
      </div>
    );
  }

  // AuthGate: unauthenticated -> /login?next=...
  if (!sessionQuery.data?.user) {
    const nextPath = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(nextPath)}`} replace />;
  }

  // StaffGate: logged-in user without a student profile row
  if (isStaff || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAF8] px-4">
        <Card className="w-full max-w-md text-center">
          <h1 className="text-lg font-bold text-slate-900">{AR.access.staffRejectedTitle}</h1>
          <p className="mt-2 text-sm text-slate-600">{AR.access.staffRejectedBody}</p>
          <div className="mt-5 flex justify-center">
            <Button onClick={() => void logout()}>{AR.nav.logout}</Button>
          </div>
        </Card>
      </div>
    );
  }

  // BlockedGate: blocked student sees only support + sign-out
  if (profile.is_blocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAF8] px-4">
        <Card className="w-full max-w-md text-center">
          <h1 className="text-lg font-bold text-red-700">{AR.access.blockedTitle}</h1>
          <p className="mt-2 text-sm text-slate-700">{AR.access.blockedBody}</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <a
              href={getSupportWhatsappUrl(`مرحبًا، حسابي موقوف (${profile.phone})`)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#187750] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#125C3E]"
            >
              {AR.profile.supportWhatsappBtn}
            </a>
            <Button variant="outline" onClick={() => void logout()}>
              {AR.nav.logout}
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const unreadCount = unreadQuery.data ?? 0;
  const hasYearEndReport = (reportsQuery.data?.length ?? 0) > 0;

  const navItems = [
    { to: '/app', label: AR.nav.home, icon: Home, exact: true },
    { to: '/app/courses', label: AR.nav.courses, icon: BookOpen, exact: false },
    { to: '/app/exams', label: AR.nav.exams, icon: FileCheck2, exact: false },
    { to: '/app/results', label: AR.nav.results, icon: GraduationCap, exact: false },
  ];

  const isNavActive = (to: string, exact: boolean) =>
    exact ? location.pathname === to : location.pathname.startsWith(to);

  return (
    <div className="min-h-screen bg-[#F8FAF8] text-slate-900">
      {sessionReplaced ? (
        <SessionReplacedDialog
          onConfirm={async () => {
            await logout();
          }}
        />
      ) : null}

      {!isExamAttemptRoute ? (
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex items-center gap-8">
              <Link
                to="/app"
                className="shrink-0 whitespace-nowrap text-base font-bold text-slate-900 sm:text-lg"
              >
                {AR.brand.name}
              </Link>

              <nav className="hidden items-center gap-6 md:flex" aria-label="التنقل الرئيسي">
                {navItems.map((item) => {
                  const active = isNavActive(item.to, item.exact);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`whitespace-nowrap border-b-2 py-5 text-sm font-medium transition-colors ${
                        active
                          ? 'border-[#187750] text-[#187750]'
                          : 'border-transparent text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="flex items-center gap-3">
              {access ? (
                <Link
                  to="/app/subscribe"
                  className="hidden whitespace-nowrap text-xs font-medium text-slate-600 hover:text-[#187750] lg:inline-block"
                >
                  {access.statusBadgeText}
                </Link>
              ) : null}

              <Link
                to="/app/notifications"
                aria-label={AR.nav.notifications}
                className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 ? (
                  <span className="absolute -top-1 -left-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#187750] px-1 text-[11px] font-bold text-white tabular-nums">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                ) : null}
              </Link>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((o) => !o)}
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  <User className="h-4 w-4 text-slate-600" />
                  <span className="hidden max-w-[120px] truncate sm:inline">
                    {profile.full_name.split(' ')[0]}
                  </span>
                </button>

                {accountMenuOpen ? (
                  <div
                    role="menu"
                    className="absolute left-0 top-13 z-40 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg"
                  >
                    <div className="border-b border-slate-100 px-3 py-2 text-xs text-slate-500">
                      <p className="truncate font-semibold text-slate-900">{profile.full_name}</p>
                      {access ? <p className="mt-0.5">{access.statusBadgeText}</p> : null}
                    </div>
                    <Link
                      to="/app/profile"
                      role="menuitem"
                      className="flex min-h-[44px] items-center gap-2.5 rounded-xl px-3 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <User className="h-4 w-4" />
                      <span>{AR.nav.profile}</span>
                    </Link>
                    <Link
                      to="/app/subscribe"
                      role="menuitem"
                      className="flex min-h-[44px] items-center gap-2.5 rounded-xl px-3 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <CreditCard className="h-4 w-4" />
                      <span>{AR.nav.subscribe}</span>
                    </Link>
                    <Link
                      to="/app/payments"
                      role="menuitem"
                      className="flex min-h-[44px] items-center gap-2.5 rounded-xl px-3 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <Wallet className="h-4 w-4" />
                      <span>{AR.nav.payments}</span>
                    </Link>
                    {hasYearEndReport ? (
                      <Link
                        to="/app/report"
                        role="menuitem"
                        className="flex min-h-[44px] items-center gap-2.5 rounded-xl px-3 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <FileText className="h-4 w-4" />
                        <span>{AR.nav.report}</span>
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void logout()}
                      className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-red-700 hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>{AR.nav.logout}</span>
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </header>
      ) : null}

      <main
        className={
          isExamAttemptRoute
            ? 'mx-auto max-w-6xl px-3 py-4 sm:px-6'
            : 'mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 md:pb-12'
        }
      >
        {isAuthenticatedStudent ? <Outlet /> : null}
      </main>

      {!isExamAttemptRoute ? (
        <>
          {/* Mobile bottom navigation bar */}
          <nav
            aria-label="التنقل السفلي"
            className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white md:hidden"
          >
            <div className="grid grid-cols-5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item.to, item.exact);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                      active ? 'text-[#187750]' : 'text-slate-600'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={() => setMobileMoreOpen(true)}
                className="flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-600"
              >
                <Menu className="h-5 w-5" />
                <span className="whitespace-nowrap">{AR.nav.more}</span>
              </button>
            </div>
          </nav>

          {/* Mobile "More" sheet */}
          {mobileMoreOpen ? (
            <div className="fixed inset-0 z-50 flex items-end bg-slate-900/40 md:hidden">
              <div className="w-full rounded-t-2xl bg-white p-5">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-bold text-slate-900">{AR.nav.more}</span>
                  <button
                    type="button"
                    onClick={() => setMobileMoreOpen(false)}
                    aria-label={AR.common.close}
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                {access ? (
                  <p className="mb-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
                    {access.statusBadgeText}
                  </p>
                ) : null}
                <div className="space-y-1">
                  <Link
                    to="/app/profile"
                    className="flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <User className="h-4 w-4" />
                    <span>{AR.nav.profile}</span>
                  </Link>
                  <Link
                    to="/app/subscribe"
                    className="flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <CreditCard className="h-4 w-4" />
                    <span>{AR.nav.subscribe}</span>
                  </Link>
                  <Link
                    to="/app/payments"
                    className="flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <Wallet className="h-4 w-4" />
                    <span>{AR.nav.payments}</span>
                  </Link>
                  {hasYearEndReport ? (
                    <Link
                      to="/app/report"
                      className="flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
                    >
                      <FileText className="h-4 w-4" />
                      <span>{AR.nav.report}</span>
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-red-700 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>{AR.nav.logout}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
