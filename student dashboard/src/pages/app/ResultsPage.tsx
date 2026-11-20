import { useQuery } from '@tanstack/react-query';
import { Card, EmptyState, ErrorBanner, PageLoader } from '../../components/ui/Primitives';
import { useStudentApi } from '../../data/api-provider';
import { queryKeys } from '../../data/query-keys';
import { triggerSessionReplacedIfApplicable, useSessionContext } from '../../features/auth/use-session';
import { AR } from '../../i18n/ar';
import { formatCairoDateTime, formatPercentage } from '../../lib/format';

export function ResultsPage() {
  const api = useStudentApi();
  const sessionQuery = useSessionContext();
  const profile = sessionQuery.data?.profile;

  const resultsQuery = useQuery({
    queryKey: queryKeys.myResults,
    queryFn: async () => {
      try {
        return await api.getMyResults();
      } catch (err) {
        triggerSessionReplacedIfApplicable(err);
        throw err;
      }
    },
    enabled: Boolean(profile),
  });

  const coursesMapQuery = useQuery({
    queryKey: queryKeys.coursesMap,
    queryFn: () => api.getAllCoursesMap(),
    enabled: Boolean(profile),
  });

  if (resultsQuery.isLoading) return <PageLoader />;
  if (resultsQuery.isError) {
    return <ErrorBanner error={resultsQuery.error} onRetry={() => void resultsQuery.refetch()} />;
  }

  const results = resultsQuery.data ?? [];
  const coursesMap = coursesMapQuery.data ?? {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{AR.results.pageTitle}</h1>
        <p className="mt-1 text-sm text-slate-600">{AR.results.privacyNote}</p>
      </div>

      {results.length === 0 ? (
        <EmptyState
          title={AR.results.emptyResults}
          actionLabel={AR.nav.exams}
          actionTo="/app/exams"
        />
      ) : (
        <div className="space-y-4">
          {results.map((r) => {
            const courseName = coursesMap[r.course_id]?.name_ar ?? 'مادة دراسية';
            const pct = formatPercentage(r.total_score, r.max_score);

            return (
              <Card key={r.exam_id} className="space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs text-slate-500">
                      {courseName} · {formatCairoDateTime(r.submitted_at)}
                    </p>
                    <h2 className="mt-1 text-lg font-bold text-slate-900">{r.exam_title}</h2>
                  </div>
                  <p className="text-2xl font-bold text-[#187750] tabular-nums">{pct}</p>
                </div>

                <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
                  <div>
                    <p className="text-xs text-slate-500">{AR.results.mcqScore}</p>
                    <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                      {r.mcq_score}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">{AR.results.essayScore}</p>
                    <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                      {r.essay_score}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">{AR.results.totalScore}</p>
                    <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                      {r.total_score} / {r.max_score}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">{AR.results.percentage}</p>
                    <p className="mt-1 text-base font-bold text-[#187750] tabular-nums">{pct}</p>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
