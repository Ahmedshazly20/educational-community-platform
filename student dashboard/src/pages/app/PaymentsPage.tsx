import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  PageLoader,
} from '../../components/ui/Primitives';
import { useStudentApi } from '../../data/api-provider';
import { queryKeys } from '../../data/query-keys';
import {
  triggerSessionReplacedIfApplicable,
  useReferenceData,
  useSessionContext,
} from '../../features/auth/use-session';
import { AR } from '../../i18n/ar';
import { formatCairoDateTime } from '../../lib/format';

export function PaymentsPage() {
  const api = useStudentApi();
  const sessionQuery = useSessionContext();
  const refQuery = useReferenceData();
  const profile = sessionQuery.data?.profile;
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});

  const paymentsQuery = useQuery({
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

  const handleLoadProof = async (reqId: string, proofPath: string) => {
    const url = await api.getPaymentProofSignedUrl(proofPath);
    if (url) {
      setSignedUrls((prev) => ({ ...prev, [reqId]: url }));
    }
  };

  if (paymentsQuery.isLoading || refQuery.isLoading) return <PageLoader />;
  if (paymentsQuery.isError) {
    return <ErrorBanner error={paymentsQuery.error} onRetry={() => void paymentsQuery.refetch()} />;
  }

  const requests = paymentsQuery.data ?? [];
  const termsMap = new Map((refQuery.data?.terms ?? []).map((t) => [t.id, t.name_ar]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">{AR.payments.pageTitle}</h1>
        <Link
          to="/app/subscribe"
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#187750] px-5 py-2 text-sm font-semibold text-white hover:bg-[#125C3E]"
        >
          {AR.nav.subscribe}
        </Link>
      </div>

      {requests.length === 0 ? (
        <EmptyState
          title={AR.payments.emptyPayments}
          actionLabel={AR.nav.subscribe}
          actionTo="/app/subscribe"
        />
      ) : (
        <div className="space-y-4">
          {requests.map((req) => {
            const termName = termsMap.get(req.term_id) ?? 'الترم';
            const statusText =
              req.status === 'approved'
                ? AR.payments.statusApproved
                : req.status === 'rejected'
                  ? AR.payments.statusRejected
                  : AR.payments.statusPending;
            const statusClass =
              req.status === 'approved'
                ? 'text-[#187750]'
                : req.status === 'rejected'
                  ? 'text-red-700'
                  : 'text-amber-700';

            return (
              <Card key={req.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-base font-bold text-slate-900">
                      {termName} ·{' '}
                      <span className="tabular-nums">
                        {req.amount_egp} {AR.common.egp}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-slate-600 tabular-nums">
                      رقم المحوّل: <span dir="ltr">{req.sender_phone}</span> ·{' '}
                      {formatCairoDateTime(req.created_at)}
                    </p>
                  </div>
                  <span className={`text-sm font-bold ${statusClass}`}>{statusText}</span>
                </div>

                {req.status === 'rejected' && req.reject_reason ? (
                  <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
                    سبب الرفض: {req.reject_reason}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {req.proof_path && !signedUrls[req.id] ? (
                    <Button
                      variant="outline"
                      onClick={() => void handleLoadProof(req.id, req.proof_path!)}
                    >
                      <Image className="h-4 w-4" />
                      <span>{AR.payments.viewProof}</span>
                    </Button>
                  ) : null}

                  {req.status === 'approved' ? (
                    <Link
                      to="/app/courses"
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#187750] px-4 py-2 text-sm font-semibold text-[#187750] hover:bg-[#F3FAF6]"
                    >
                      {AR.payments.goToTerm}
                    </Link>
                  ) : null}

                  {req.status === 'rejected' ? (
                    <Link
                      to={`/app/subscribe?term=${encodeURIComponent(req.term_id)}`}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#187750] px-4 py-2 text-sm font-semibold text-white hover:bg-[#125C3E]"
                    >
                      {AR.payments.resubmitBtn}
                    </Link>
                  ) : null}
                </div>

                {signedUrls[req.id] ? (
                  <div className="pt-2">
                    <img
                      src={signedUrls[req.id]}
                      alt="إيصال التحويل"
                      referrerPolicy="no-referrer"
                      className="max-h-60 rounded-xl border border-slate-200 object-contain"
                    />
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
