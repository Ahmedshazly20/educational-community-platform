import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Clock } from 'lucide-react';
import { Card, EmptyState, ErrorBanner, PageLoader } from '../../components/ui/Primitives';
import { useStudentApi } from '../../data/api-provider';
import type { MyExamRow } from '../../data/client';
import { queryKeys } from '../../data/query-keys';
import { triggerSessionReplacedIfApplicable, useSessionContext } from '../../features/auth/use-session';
import { AR } from '../../i18n/ar';
import { formatCairoDateTime, formatCountdown } from '../../lib/format';
import { ServerClock } from '../../lib/server-clock';

export function ExamsListPage() {
  const api = useStudentApi();
  const sessionQuery = useSessionContext();
  const profile = sessionQuery.data?.profile;
  const [clock] = useState(() => new ServerClock());
  const [tick, setTick] = useState(0);

  const examsQuery = useQuery({
    queryKey: queryKeys.myExams,
    queryFn: async () => {
      try {
        const rows = await api.getMyExams();
        if (rows[0]?.server_now) clock.sync(rows[0].server_now);
        return rows;
      } catch (err) {
        triggerSessionReplacedIfApplicable(err);
        throw err;
      }
    },
    enabled: Boolean(profile),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const coursesMapQuery = useQuery({
    queryKey: queryKeys.coursesMap,
    queryFn: () => api.getAllCoursesMap(),
    enabled: Boolean(profile),
  });

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Schedule exact refetch when next upcoming exam starts
  useEffect(() => {
    const rows = examsQuery.data ?? [];
    const upcomingTimes = rows
      .filter((r) => r.phase === 'upcoming')
      .map((r) => clock.getMsUntil(r.starts_at))
      .filter((ms) => ms > 0 && ms < 3_600_000);

    if (upcomingTimes.length === 0) return;
    const nextMs = Math.min(...upcomingTimes) + 500;
    const timer = window.setTimeout(() => {
      void examsQuery.refetch();
    }, nextMs);
    return () => window.clearTimeout(timer);
  }, [examsQuery.data, clock, examsQuery]);

  if (examsQuery.isLoading) return <PageLoader />;
  if (examsQuery.isError) {
    return <ErrorBanner error={examsQuery.error} onRetry={() => void examsQuery.refetch()} />;
  }

  const exams = examsQuery.data ?? [];
  const coursesMap = coursesMapQuery.data ?? {};

  const activeExams = exams.filter((e) => e.phase === 'open' || e.phase === 'in_progress');
  const upcomingExams = exams.filter((e) => e.phase === 'upcoming');
  const submittedExams = exams.filter((e) => e.phase === 'submitted');
  const missedExams = exams.filter((e) => e.phase === 'missed');

  const renderExamCard = (exam: MyExamRow) => {
    const courseName = coursesMap[exam.course_id]?.name_ar ?? 'مادة دراسية';
    const targetIso = exam.phase === 'upcoming' ? exam.starts_at : exam.ends_at;
    const remainingMs = clock.getMsUntil(targetIso);

    return (
      <Card key={`${exam.exam_id}-${exam.session_id}`} data-tick={tick}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs text-slate-500">
              {courseName} · {exam.session_name}
            </p>
            <h3 className="mt-1 text-base font-bold text-slate-900">{exam.title}</h3>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums">
              <span>{formatCairoDateTime(exam.starts_at)}</span>
              <span aria-hidden="true">·</span>
              <span>{AR.exams.durationLabel(exam.duration_minutes)}</span>
              {exam.phase === 'upcoming' || exam.phase === 'open' || exam.phase === 'in_progress' ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#187750]">
                    <Clock className="h-3.5 w-3.5" />
                    <span>
                      {exam.phase === 'upcoming' ? AR.exams.startsIn : AR.exams.endsIn}{' '}
                      {formatCountdown(remainingMs)}
                    </span>
                  </span>
                </>
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {!exam.has_access && (exam.phase === 'open' || exam.phase === 'in_progress' || exam.phase === 'upcoming') ? (
              <Link
                to={`/app/subscribe?term=${encodeURIComponent(exam.term_id)}`}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#187750] px-4 py-2 text-sm font-semibold text-[#187750] hover:bg-[#F3FAF6]"
              >
                {AR.access.paywallCta}
              </Link>
            ) : exam.phase === 'open' ? (
              <Link
                to={`/app/exams/${encodeURIComponent(exam.exam_id)}`}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#187750] px-5 py-2 text-sm font-semibold text-white hover:bg-[#125C3E]"
              >
                {AR.exams.startExam}
              </Link>
            ) : exam.phase === 'in_progress' ? (
              <Link
                to={`/app/exams/${encodeURIComponent(exam.exam_id)}/attempt`}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#187750] px-5 py-2 text-sm font-semibold text-white hover:bg-[#125C3E]"
              >
                {AR.exams.resumeExam}
              </Link>
            ) : exam.phase === 'submitted' ? (
              exam.result_visible ? (
                <Link
                  to="/app/results"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#187750] px-4 py-2 text-sm font-semibold text-[#187750] hover:bg-[#F3FAF6]"
                >
                  {AR.exams.viewResult}
                </Link>
              ) : (
                <span className="text-xs font-medium text-slate-600">
                  {AR.exams.submittedLabel} · {AR.exams.resultPending}
                </span>
              )
            ) : exam.phase === 'missed' ? (
              <span className="text-xs font-medium text-red-700">{AR.exams.missedLabel}</span>
            ) : null}
          </div>
        </div>
      </Card>
    );
  };

  const sections = [
    { key: 'active', title: AR.exams.sectionActive, items: activeExams },
    { key: 'upcoming', title: AR.exams.sectionUpcoming, items: upcomingExams },
    { key: 'submitted', title: AR.exams.sectionSubmitted, items: submittedExams },
    { key: 'missed', title: AR.exams.sectionMissed, items: missedExams },
  ].filter((sec) => sec.items.length > 0);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">{AR.exams.pageTitle}</h1>

      {exams.length === 0 ? (
        <EmptyState title={AR.exams.emptyAll} actionLabel={AR.nav.courses} actionTo="/app/courses" />
      ) : (
        <div className="space-y-8">
          {sections.map((sec) => (
            <section key={sec.key} className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">{sec.title}</h2>
              <div className="space-y-3">{sec.items.map(renderExamCard)}</div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
