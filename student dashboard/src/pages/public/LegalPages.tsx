import { Link } from 'react-router-dom';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { Card } from '../../components/ui/Primitives';
import { LEGAL_CONTENT } from '../../i18n/legal';

function LegalDocumentPage({ docKey }: { docKey: 'terms' | 'privacy' }) {
  const doc = LEGAL_CONTENT[docKey];
  return (
    <PublicLayout>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <Card>
          <h1 className="text-2xl font-bold text-slate-900">{doc.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{doc.updatedAt}</p>
          <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            {LEGAL_CONTENT.notice}
          </p>

          <div className="mt-6 space-y-6">
            {doc.sections.map((sec) => (
              <section key={sec.heading}>
                <h2 className="text-base font-bold text-slate-900">{sec.heading}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{sec.body}</p>
              </section>
            ))}
          </div>
        </Card>
      </div>
    </PublicLayout>
  );
}

export function TermsPage() {
  return <LegalDocumentPage docKey="terms" />;
}

export function PrivacyPage() {
  return <LegalDocumentPage docKey="privacy" />;
}

export function NotFoundPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <Card>
          <p className="font-mono text-2xl font-bold text-[#187750] tabular-nums">404</p>
          <h1 className="mt-2 text-xl font-bold text-slate-900">الصفحة غير موجودة</h1>
          <p className="mt-2 text-sm text-slate-600">
            تعذر العثور على الصفحة المطلوبة. تأكد من الرابط أو عد إلى الصفحة الرئيسية.
          </p>
          <div className="mt-6">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#187750] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#125C3E]"
            >
              العودة للرئيسية
            </Link>
          </div>
        </Card>
      </div>
    </PublicLayout>
  );
}
