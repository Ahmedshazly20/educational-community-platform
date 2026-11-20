import React from 'react';
import { Link } from 'react-router-dom';
import { AR } from '../../i18n/ar';
import { getSupportWhatsappUrl } from '../../lib/config';

export function PublicLayout({
  children,
  showHeroNav = false,
}: {
  children: React.ReactNode;
  showHeroNav?: boolean;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAF8] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          <Link
            to="/"
            className="shrink-0 whitespace-nowrap text-lg font-bold tracking-tight text-slate-900"
          >
            {AR.brand.name}
          </Link>

          {showHeroNav ? (
            <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
              <a href="#features" className="shrink-0 whitespace-nowrap hover:text-slate-900">
                المميزات
              </a>
              <a href="#how-it-works" className="shrink-0 whitespace-nowrap hover:text-slate-900">
                خطوات البدء
              </a>
              <a href="#pricing" className="shrink-0 whitespace-nowrap hover:text-slate-900">
                الاشتراك
              </a>
              <a href="#faq" className="shrink-0 whitespace-nowrap hover:text-slate-900">
                الأسئلة الشائعة
              </a>
            </nav>
          ) : (
            <div className="hidden md:block" />
          )}

          <div className="flex shrink-0 items-center gap-3">
            <Link
              to="/login"
              className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap px-3 text-sm font-medium text-slate-700 hover:text-[#187750]"
            >
              {AR.nav.login}
            </Link>
            <Link
              to="/signup"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-[#187750] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#125C3E]"
            >
              حساب جديد
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-slate-600 sm:flex-row sm:px-6">
          <p className="font-medium text-slate-800">{AR.brand.name}</p>
          <div className="flex flex-wrap items-center gap-6">
            <Link to="/terms" className="hover:text-[#187750]">
              {AR.landing.footerTerms}
            </Link>
            <Link to="/privacy" className="hover:text-[#187750]">
              {AR.landing.footerPrivacy}
            </Link>
            <a
              href={getSupportWhatsappUrl('مرحبًا، أحتاج مساعدة بخصوص منصة مجتمع ثانوية عامة')}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#187750]"
            >
              {AR.landing.footerSupport}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
