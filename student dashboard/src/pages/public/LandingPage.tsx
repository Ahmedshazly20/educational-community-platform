import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ChevronDown, Smartphone } from 'lucide-react';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { useSessionContext } from '../../features/auth/use-session';
import { AR } from '../../i18n/ar';
import { APP_CONFIG } from '../../lib/config';

export function LandingPage() {
  const sessionQuery = useSessionContext();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [examImgFailed, setExamImgFailed] = useState(false);

  if (sessionQuery.data?.profile) {
    return <Navigate to="/app" replace />;
  }

  return (
    <PublicLayout showHeroNav>
      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
        <div className="grid items-stretch gap-8 lg:grid-cols-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-semibold text-[#187750]">لطلاب الصف الثالث الثانوي في مصر</p>
            <h1 className="mt-3 text-3xl font-bold leading-snug text-slate-900 [text-wrap:balance] sm:text-4xl lg:text-[42px]">
              {AR.landing.heroTitle}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              {AR.landing.heroSubtitle}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/signup"
                className="inline-flex min-h-[48px] items-center justify-center whitespace-nowrap rounded-xl bg-[#187750] px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-[#125C3E]"
              >
                {AR.landing.primaryCta}
              </Link>
              <Link
                to="/login"
                className="inline-flex min-h-[48px] items-center justify-center whitespace-nowrap rounded-xl border border-slate-300 bg-white px-6 py-3 text-base font-semibold text-slate-800 transition-colors hover:bg-slate-50"
              >
                {AR.landing.secondaryCta}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            {!heroImgFailed ? (
              <div className="h-full overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <img
                  src="/src/assets/images/hero_study_desk_1794816535328.jpg"
                  alt="مكتب مذاكرة هادئ لطلاب الثانوية العامة"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="h-64 w-full object-cover sm:h-80 lg:h-full"
                />
              </div>
            ) : (
              <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-[#E8F5EF] p-8 text-center lg:h-full">
                <p className="text-lg font-semibold text-[#125C3E]">{AR.brand.name}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                {AR.landing.featuresTitle}
              </h2>
              <div className="mt-8 grid gap-5 sm:grid-cols-2">
                {AR.landing.features.map((f) => (
                  <div
                    key={f.num}
                    className="rounded-2xl border border-slate-200 bg-[#F8FAF8] p-5"
                  >
                    <p className="font-mono text-sm font-semibold text-[#187750] tabular-nums">
                      {f.num}.
                    </p>
                    <h3 className="mt-2 text-lg font-bold text-slate-900">{f.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{f.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5">
              {!examImgFailed ? (
                <div className="overflow-hidden rounded-2xl border border-slate-200">
                  <img
                    src="/src/assets/images/feature_exam_focus_1794816536051.jpg"
                    alt="تنظيم الدروس والامتحانات على المنصة"
                    referrerPolicy="no-referrer"
                    onError={() => setExamImgFailed(true)}
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          {AR.landing.howItWorksTitle}
        </h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {AR.landing.steps.map((step) => (
            <div key={step.num} className="rounded-2xl border border-slate-200 bg-white p-6">
              <span className="font-mono text-sm font-semibold text-[#187750] tabular-nums">
                {step.num}
              </span>
              <h3 className="mt-2 text-lg font-bold text-slate-900">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing Note & Android App */}
      <section id="pricing" className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-[#F3FAF6] p-6 sm:p-8">
            <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
              {AR.landing.pricingTitle}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-slate-700">
              {AR.landing.pricingNote}
            </p>
            <div className="mt-6">
              <Link
                to="/signup"
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#187750] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#125C3E]"
              >
                {AR.landing.primaryCta}
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-[#F8FAF8] p-6 sm:p-8">
            <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
              {AR.landing.androidTitle}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-slate-700">
              {AR.landing.androidDesc}
            </p>
            <div className="mt-6">
              <a
                href={APP_CONFIG.androidAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Smartphone className="h-4 w-4 text-[#187750]" />
                <span>{AR.landing.androidBtn}</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">{AR.landing.faqTitle}</h2>
        <div className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {AR.landing.faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={faq.q}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex min-h-[56px] w-full items-center justify-between gap-4 px-5 py-4 text-start text-base font-semibold text-slate-900 hover:bg-slate-50"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-slate-500 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen ? (
                  <p className="px-5 pb-5 text-sm leading-relaxed text-slate-600">{faq.a}</p>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>
    </PublicLayout>
  );
}
