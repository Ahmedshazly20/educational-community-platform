import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Lock, Unlock, Upload } from 'lucide-react';
import {
  Button,
  Card,
  ErrorBanner,
  PageLoader,
  useToastStore,
} from '../../components/ui/Primitives';
import { useStudentApi } from '../../data/api-provider';
import { paymentRequestSchema } from '../../data/client';
import { queryKeys } from '../../data/query-keys';
import {
  triggerSessionReplacedIfApplicable,
  useAccessState,
  useReferenceData,
  useSessionContext,
} from '../../features/auth/use-session';
import { AR } from '../../i18n/ar';
import { hasTermAccess } from '../../lib/access';
import { APP_CONFIG } from '../../lib/config';
import { validateProofFile } from '../../lib/device';
import { AppError, normalizeError } from '../../lib/errors';
import { formatCairoDate } from '../../lib/format';

export function SubscribePage() {
  const api = useStudentApi();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const pushToast = useToastStore((s) => s.push);
  const sessionQuery = useSessionContext();
  const refQuery = useReferenceData();
  const { access } = useAccessState();
  const profile = sessionQuery.data?.profile;

  const plansQuery = useQuery({
    queryKey: queryKeys.plans(profile?.track_id ?? ''),
    queryFn: () => api.getPlansForTrack(profile!.track_id),
    enabled: Boolean(profile?.track_id),
  });

  const requestsQuery = useQuery({
    queryKey: queryKeys.paymentRequests,
    queryFn: async () => {
      try {
        return await api.getPaymentRequests();
      } catch (err) {
        triggerSessionReplacedIfApplicable(err);
        throw err;
      }
    },
    enabled: Boolean(profile),
  });

  const terms = refQuery.data?.terms ?? [];
  const requestedTermId = searchParams.get('term');
  const selectedTerm =
    terms.find((t) => t.id === requestedTermId) ?? terms[0] ?? null;

  const [senderPhone, setSenderPhone] = useState(profile?.phone ?? '');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [formError, setFormError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (profile?.phone && !senderPhone) {
      setSenderPhone(profile.phone);
    }
  }, [profile?.phone, senderPhone]);

  useEffect(() => {
    return () => {
      if (proofPreviewUrl) URL.revokeObjectURL(proofPreviewUrl);
    };
  }, [proofPreviewUrl]);

  if (refQuery.isLoading || plansQuery.isLoading || requestsQuery.isLoading) {
    return <PageLoader />;
  }

  if (plansQuery.isError) {
    return <ErrorBanner error={plansQuery.error} onRetry={() => void plansQuery.refetch()} />;
  }

  const plans = plansQuery.data ?? [];
  const requests = requestsQuery.data ?? [];
  const activePlan = selectedTerm
    ? plans.find((p) => p.term_id === selectedTerm.id && p.is_active) ?? null
    : null;

  const pendingRequestForTerm = selectedTerm
    ? requests.find((r) => r.term_id === selectedTerm.id && r.status === 'pending') ?? null
    : null;

  const hasActiveSubscriptionForTerm = selectedTerm
    ? access?.activeSubscriptions.some((s) => s.term_id === selectedTerm.id) ?? false
    : false;

  const isTermPurchaseOpen = selectedTerm?.access_ends_at
    ? new Date(selectedTerm.access_ends_at).getTime() > Date.now()
    : false;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormError(null);
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setProofFile(null);
      setProofPreviewUrl(null);
      return;
    }
    const validation = validateProofFile(file);
    if (!validation.ok) {
      setFormError(new AppError(validation.code));
      e.target.value = '';
      setProofFile(null);
      setProofPreviewUrl(null);
      return;
    }
    setProofFile(file);
    try {
      setProofPreviewUrl(URL.createObjectURL(file));
    } catch {
      setProofPreviewUrl(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTerm) return;
    setFormError(null);

    const parsed = paymentRequestSchema.safeParse({
      term_id: selectedTerm.id,
      sender_phone: senderPhone,
    });
    if (!parsed.success) {
      setFormError(new Error(parsed.error.issues[0]?.message ?? 'راجع رقم الموبايل'));
      return;
    }

    setSubmitting(true);
    let uploadedPath: string | null = null;
    try {
      if (proofFile) {
        uploadedPath = await api.uploadPaymentProof(proofFile);
      }
      await api.createPaymentRequest({
        term_id: parsed.data.term_id,
        sender_phone: parsed.data.sender_phone,
        proof_path: uploadedPath,
      });

      setProofFile(null);
      setProofPreviewUrl(null);
      pushToast(AR.subscribe.requestSentSuccess, 'success');
      await queryClient.invalidateQueries({ queryKey: queryKeys.paymentRequests });
    } catch (err) {
      if (uploadedPath) {
        await api.deletePaymentProof(uploadedPath);
      }
      if (triggerSessionReplacedIfApplicable(err)) return;
      setFormError(normalizeError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{AR.subscribe.pageTitle}</h1>
        <p className="mt-1 text-sm text-slate-600">{AR.subscribe.subtitle}</p>
      </div>

      {/* Terms Overview Grid */}
      <div className="grid gap-4 sm:grid-cols-2">
        {terms.map((term) => {
          const isSelected = term.id === selectedTerm?.id;
          const isOpen = hasTermAccess(access, term.id);
          const plan = plans.find((p) => p.term_id === term.id && p.is_active);
          const termSub = access?.activeSubscriptions.find((s) => s.term_id === term.id);

          return (
            <button
              key={term.id}
              type="button"
              onClick={() => setSearchParams({ term: term.id })}
              className={`rounded-2xl border p-5 text-start transition-colors ${
                isSelected
                  ? 'border-[#187750] bg-[#F3FAF6]'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-lg font-bold text-slate-900">{term.name_ar}</span>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold ${
                    isOpen ? 'text-[#187750]' : 'text-slate-600'
                  }`}
                >
                  {isOpen ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                  <span>{isOpen ? AR.courses.openTerm : AR.courses.lockedTerm}</span>
                </span>
              </div>
              <p className="mt-2 text-sm font-bold text-[#125C3E] tabular-nums">
                {plan ? `${plan.price_egp} ${AR.common.egp}` : AR.subscribe.noPlanAvailable}
              </p>
              {termSub ? (
                <p className="mt-1 text-xs text-slate-600 tabular-nums">
                  مشترك حتى {formatCairoDate(termSub.ends_at)}
                </p>
              ) : null}
            </button>
          );
        })}
      </div>

      {selectedTerm ? (
        <Card className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <h2 className="text-lg font-bold text-slate-900">
              طلب اشتراك — {selectedTerm.name_ar}
            </h2>
            <Link
              to="/app/payments"
              className="text-sm font-semibold text-[#187750] hover:underline"
            >
              عرض طلباتي السابقة
            </Link>
          </div>

          {!isTermPurchaseOpen ? (
            <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm font-medium text-slate-700">
              {AR.subscribe.termUnavailable}
            </p>
          ) : !activePlan ? (
            <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm font-medium text-slate-700">
              {AR.subscribe.noPlanAvailable}
            </p>
          ) : hasActiveSubscriptionForTerm ? (
            <div className="flex items-center gap-3 rounded-xl border border-[#187750]/25 bg-[#F3FAF6] p-4 text-sm font-semibold text-[#125C3E]">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>{AR.subscribe.alreadySubscribedNotice}</span>
            </div>
          ) : pendingRequestForTerm ? (
            <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <p className="font-bold">{AR.subscribe.pendingExistsNotice}</p>
              <p className="tabular-nums">
                المبلغ: {pendingRequestForTerm.amount_egp} {AR.common.egp} · رقم المحوّل:{' '}
                <span dir="ltr">{pendingRequestForTerm.sender_phone}</span> · تاريخ الإرسال:{' '}
                {formatCairoDate(pendingRequestForTerm.created_at)}
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {/* Static transfer instructions */}
              <div className="rounded-xl border border-slate-200 bg-[#F8FAF8] p-4">
                <p className="text-sm font-bold text-slate-900">{AR.subscribe.instructionsTitle}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                  {APP_CONFIG.paymentInstructions}
                </p>
              </div>

              {/* Read-only plan price (NO editable amount field) */}
              <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
                <p className="text-xs text-slate-500">{AR.subscribe.amountLabel}</p>
                <p className="mt-1 text-xl font-bold text-[#187750] tabular-nums">
                  {activePlan.price_egp} {AR.common.egp}
                </p>
              </div>

              {formError ? <ErrorBanner error={formError} /> : null}

              <div>
                <label htmlFor="sender-phone" className="block text-sm font-medium text-slate-800">
                  {AR.subscribe.senderPhoneLabel}
                </label>
                <input
                  id="sender-phone"
                  type="tel"
                  inputMode="numeric"
                  dir="ltr"
                  value={senderPhone}
                  onChange={(e) => setSenderPhone(e.target.value)}
                  placeholder="01xxxxxxxxx"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-left text-sm tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="proof-file" className="block text-sm font-medium text-slate-800">
                  {AR.subscribe.proofLabel}
                </label>
                <label
                  htmlFor="proof-file"
                  className="mt-1.5 flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 hover:border-[#187750]"
                >
                  <Upload className="h-4 w-4 text-[#187750]" />
                  <span>{proofFile ? proofFile.name : 'اختر صورة الإيصال (اختياري)'}</span>
                </label>
                <input
                  id="proof-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                />

                {proofPreviewUrl ? (
                  <div className="mt-3">
                    <img
                      src={proofPreviewUrl}
                      alt="معاينة إيصال الدفع"
                      className="max-h-48 rounded-xl border border-slate-200 object-contain"
                    />
                  </div>
                ) : null}
              </div>

              <Button type="submit" loading={submitting} className="w-full sm:w-auto">
                {AR.subscribe.submitRequestBtn}
              </Button>
            </form>
          )}
        </Card>
      ) : null}
    </div>
  );
}
