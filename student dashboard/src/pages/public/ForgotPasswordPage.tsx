import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { Card } from '../../components/ui/Primitives';
import { AR } from '../../i18n/ar';
import { getSupportWhatsappUrl } from '../../lib/config';

export function ForgotPasswordPage() {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  const message = [
    'مرحبًا، أحتاج لإعادة تعيين كلمة المرور لحسابي في مجتمع ثانوية عامة.',
    name.trim() ? `الاسم: ${name.trim()}` : null,
    phone.trim() ? `رقم الموبايل: ${phone.trim()}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <PublicLayout>
      <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <Card>
          <h1 className="text-2xl font-bold text-slate-900">{AR.auth.forgotTitle}</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{AR.auth.forgotBody}</p>

          <div className="mt-6 space-y-4">
            <div>
              <label htmlFor="forgot-name" className="block text-sm font-medium text-slate-800">
                {AR.auth.fullNameLabel}
              </label>
              <input
                id="forgot-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: سلمى أحمد"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="forgot-phone" className="block text-sm font-medium text-slate-800">
                {AR.auth.phoneLabel}
              </label>
              <input
                id="forgot-phone"
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={AR.auth.phonePlaceholder}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-left text-sm tabular-nums"
              />
            </div>

            <a
              href={getSupportWhatsappUrl(message)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#187750] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#125C3E]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>{AR.auth.forgotWhatsappBtn}</span>
            </a>
          </div>

          <p className="mt-5 text-center text-sm">
            <Link to="/login" className="font-semibold text-[#187750] hover:underline">
              العودة إلى {AR.nav.login}
            </Link>
          </p>
        </Card>
      </div>
    </PublicLayout>
  );
}
