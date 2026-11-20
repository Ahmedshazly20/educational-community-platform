import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  PageLoader,
  PaywallPanel,
} from '../../components/ui/Primitives';
import { useStudentApi } from '../../data/api-provider';
import { queryKeys } from '../../data/query-keys';
import { triggerSessionReplacedIfApplicable, useSessionContext } from '../../features/auth/use-session';
import { AR } from '../../i18n/ar';
import { normalizeError } from '../../lib/errors';
import { formatCairoDateTime } from '../../lib/format';

export function ExamPreStartPage() {
  const { examId = '' } = useParams();
  const navigate = useNavigate();
  const api = useStudentApi();
  const sessionQuery = useSessionContext();
  const profile = sessionQuery.data?.profile;

  const [confirmed, setConfirmed] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<unknown>(null);

  const examsQuery = useQuery({
    queryKey: queryKeys.myExams,
    queryFn: () => api.getMyExams(),
    enabled: Boolean(profile),
  });

  const coursesMapQuery = useQuery({
    queryKey: queryKeys.coursesMap,
    queryFn: () => api.getAllCoursesMap(),
    enabled: Boolean(profile),
  });

  if (examsQuery.isLoading) return <PageLoader />;
  if (examsQuery.isError) {
    return <ErrorBanner error={examsQuery.error} onRetry={() => void examsQuery.refetch()} />;
  }

  const exam = (examsQuery.data ?? []).find((e) => e.exam_id === examId);
  if (!exam) {
    return (
      <EmptyState
        title="الامتحان غير متاح لمجموعتك أو محافظتك"
        actionLabel={AR.exams.backToList}
        actionTo="/app/exams"
      />
    );
  }

  const courseName = coursesMapQuery.data?.[exam.course_id]?.name_ar ?? 'مادة دراسية';

  const handleStart = async () => {
    setStartError(null);
    setStarting(true);
    try {
      await api.startAttempt(exam.exam_id);
      navigate(`/app/exams/${encodeURIComponent(exam.exam_id)}/attempt`);
    } catch (err) {
      if (triggerSessionReplacedIfApplicable(err)) return;
      setStartError(normalizeError(err));
    } finally {
      setStarting(false);
    }
  };

  const normalizedStartErr = startError ? normalizeError(startError) : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        to="/app/exams"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#187750]"
      >
        <ArrowRight className="h-4 w-4" />
        <span>{AR.exams.backToList}</span>
      </Link>

      <Card className="space-y-5">
        <div>
          <p className="text-xs text-slate-500">
            {courseName} · {exam.session_name}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{exam.title}</h1>
          <div className="mt-3 flex flex-wrap gap-3 text-sm text-slate-700 tabular-nums">
            <span>موعد الجلسة: {formatCairoDateTime(exam.starts_at)}</span>
            <span aria-hidden="true">·</span>
            <span>المدة: {AR.exams.durationLabel(exam.duration_minutes)}</span>
          </div>
        </div>

        {!exam.has_access || normalizedStartErr?.code === 'NO_ACTIVE_SUBSCRIPTION' ? (
          <PaywallPanel termId={exam.term_id} priceEgp={null} />
        ) : (
          <>
            <div className="rounded-xl border border-slate-200 bg-[#F8FAF8] p-4">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <ShieldCheck className="h-5 w-5 text-[#187750]" />
                <h2>{AR.exams.preStartTitle}</h2>
              </div>
              <ul className="mt-3 list-disc space-y-2 pr-5 text-sm leading-relaxed text-slate-700">
                {AR.exams.preStartRules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </div>

            {normalizedStartErr ? <ErrorBanner error={normalizedStartErr} /> : null}

            {exam.phase === 'submitted' || normalizedStartErr?.code === 'ALREADY_SUBMITTED' ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <span className="text-sm font-semibold text-slate-800">
                  {AR.exams.submittedLabel}
                </span>
                <Link
                  to="/app/exams"
                  className="text-sm font-semibold text-[#187750] hover:underline"
                >
                  {AR.exams.backToList}
                </Link>
              </div>
            ) : (
              <>
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="mt-1 h-5 w-5 rounded border-slate-300 accent-[#187750]"
                  />
                  <span className="text-sm font-medium text-slate-800">
                    {AR.exams.confirmRulesCheckbox}
                  </span>
                </label>

                <Button
                  disabled={!confirmed || exam.phase === 'upcoming' || exam.phase === 'missed'}
                  loading={starting}
                  onClick={() => void handleStart()}
                  className="w-full"
                >
                  {exam.phase === 'in_progress' ? AR.exams.resumeExam : AR.exams.startNowBtn}
                </Button>
              </>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
