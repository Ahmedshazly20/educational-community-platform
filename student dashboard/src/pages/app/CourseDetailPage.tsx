import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Lock } from 'lucide-react';
import {
  Card,
  EmptyState,
  ErrorBanner,
  PageLoader,
  PaywallPanel,
} from '../../components/ui/Primitives';
import { useStudentApi } from '../../data/api-provider';
import { queryKeys } from '../../data/query-keys';
import {
  triggerSessionReplacedIfApplicable,
  useAccessState,
  useReferenceData,
  useSessionContext,
} from '../../features/auth/use-session';
import { AR } from '../../i18n/ar';
import { hasTermAccess } from '../../lib/access';

export function CourseDetailPage() {
  const { courseId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const api = useStudentApi();
  const sessionQuery = useSessionContext();
  const refQuery = useReferenceData();
  const { access } = useAccessState();
  const profile = sessionQuery.data?.profile;

  const terms = refQuery.data?.terms ?? [];
  const requestedTerm = searchParams.get('term');
  const activeTerm =
    terms.find((t) => t.id === requestedTerm) ?? terms[0] ?? null;

  const isTermOpen = activeTerm ? hasTermAccess(access, activeTerm.id) : false;

  const trackCoursesQuery = useQuery({
    queryKey: queryKeys.trackCourses(profile?.track_id ?? ''),
    queryFn: () => api.getTrackCourses(profile!.track_id),
    enabled: Boolean(profile?.track_id),
  });

  // CRITICAL: Do NOT query lessons when term is locked (C3 requirement)
  const lessonsQuery = useQuery({
    queryKey: queryKeys.lessons(courseId, activeTerm?.id ?? ''),
    queryFn: async () => {
      try {
        return await api.getLessonsForCourseTerm(courseId, activeTerm!.id);
      } catch (err) {
        triggerSessionReplacedIfApplicable(err);
        throw err;
      }
    },
    enabled: Boolean(courseId && activeTerm?.id && isTermOpen),
  });

  const plansQuery = useQuery({
    queryKey: queryKeys.plans(profile?.track_id ?? ''),
    queryFn: () => api.getPlansForTrack(profile!.track_id),
    enabled: Boolean(profile?.track_id && !isTermOpen),
  });

  if (refQuery.isLoading || trackCoursesQuery.isLoading) {
    return <PageLoader />;
  }

  const course = trackCoursesQuery.data?.find((tc) => tc.course_id === courseId)?.course;
  if (!course) {
    return (
      <EmptyState
        title="المادة غير موجودة في مسارك"
        actionLabel="العودة إلى موادي"
        actionTo="/app/courses"
      />
    );
  }

  const planForTerm =
    plansQuery.data?.find((p) => p.term_id === activeTerm?.id && p.is_active) ?? null;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/app/courses"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#187750]"
        >
          <ArrowRight className="h-4 w-4" />
          <span>{AR.lesson.breadcrumbCourses}</span>
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">{course.name_ar}</h1>
      </div>

      {/* Term Tabs */}
      <div
        role="tablist"
        aria-label="الترمات الدراسية"
        className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-1.5"
      >
        {terms.map((term) => {
          const selected = term.id === activeTerm?.id;
          const open = hasTermAccess(access, term.id);
          return (
            <button
              key={term.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setSearchParams({ term: term.id })}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                selected
                  ? 'bg-[#187750] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>{term.name_ar}</span>
              {!open ? <Lock className="h-3.5 w-3.5" aria-label={AR.courses.lockedTerm} /> : null}
            </button>
          );
        })}
      </div>

      {/* Content or Paywall */}
      {activeTerm && !isTermOpen ? (
        <PaywallPanel
          termId={activeTerm.id}
          termName={activeTerm.name_ar}
          priceEgp={planForTerm ? planForTerm.price_egp : null}
        />
      ) : lessonsQuery.isLoading ? (
        <PageLoader />
      ) : lessonsQuery.isError ? (
        <ErrorBanner error={lessonsQuery.error} onRetry={() => void lessonsQuery.refetch()} />
      ) : (lessonsQuery.data ?? []).length === 0 ? (
        <EmptyState title={AR.courses.emptyLessons} />
      ) : (
        <div className="space-y-3">
          {(lessonsQuery.data ?? []).map((lesson, idx) => (
            <Card key={lesson.id}>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-mono text-xs text-slate-500 tabular-nums">
                    درس {idx + 1}
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-slate-900">{lesson.title}</h2>
                  {lesson.summary ? (
                    <p className="mt-1 text-sm text-slate-600">{lesson.summary}</p>
                  ) : null}
                </div>
                <Link
                  to={`/app/lessons/${encodeURIComponent(lesson.id)}`}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[#187750] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#125C3E]"
                >
                  فتح الدرس
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
