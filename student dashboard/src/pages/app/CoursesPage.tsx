import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Atom, BookOpen, FlaskConical, Lock, ScrollText, Unlock } from 'lucide-react';
import { Card, EmptyState, ErrorBanner, PageLoader } from '../../components/ui/Primitives';
import { useStudentApi } from '../../data/api-provider';
import { queryKeys } from '../../data/query-keys';
import {
  useAccessState,
  useReferenceData,
  useSessionContext,
} from '../../features/auth/use-session';
import { AR } from '../../i18n/ar';
import { hasTermAccess } from '../../lib/access';

function CourseIcon({ iconKey }: { iconKey: string }) {
  switch (iconKey) {
    case 'atom':
      return <Atom className="h-5 w-5 text-[#187750]" />;
    case 'flask':
      return <FlaskConical className="h-5 w-5 text-[#187750]" />;
    case 'scroll':
      return <ScrollText className="h-5 w-5 text-[#187750]" />;
    default:
      return <BookOpen className="h-5 w-5 text-[#187750]" />;
  }
}

export function CoursesPage() {
  const api = useStudentApi();
  const sessionQuery = useSessionContext();
  const refQuery = useReferenceData();
  const { access } = useAccessState();
  const profile = sessionQuery.data?.profile;

  const trackCoursesQuery = useQuery({
    queryKey: queryKeys.trackCourses(profile?.track_id ?? ''),
    queryFn: () => api.getTrackCourses(profile!.track_id),
    enabled: Boolean(profile?.track_id),
  });

  const summaryQuery = useQuery({
    queryKey: queryKeys.courseTermSummary(profile?.track_id ?? ''),
    queryFn: () => api.getLessonItemsCountByCourseTerm(profile!.track_id),
    enabled: Boolean(profile?.track_id),
  });

  if (trackCoursesQuery.isLoading || refQuery.isLoading) {
    return <PageLoader />;
  }

  if (trackCoursesQuery.isError) {
    return (
      <ErrorBanner
        error={trackCoursesQuery.error}
        onRetry={() => void trackCoursesQuery.refetch()}
      />
    );
  }

  const trackCourses = trackCoursesQuery.data ?? [];
  const terms = refQuery.data?.terms ?? [];
  const summaries = summaryQuery.data ?? [];

  const trackName =
    refQuery.data?.tracks.find((t) => t.id === profile?.track_id)?.name_ar ?? '';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{AR.courses.pageTitle}</h1>
        {trackName ? (
          <p className="mt-1 text-sm text-slate-600">المسار الدراسي: {trackName}</p>
        ) : null}
      </div>

      {trackCourses.length === 0 ? (
        <EmptyState title={AR.courses.emptyCourses} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {trackCourses.map((tc) => (
            <Card key={tc.id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F3FAF6] border border-[#187750]/20">
                    <CourseIcon iconKey={tc.course.icon_key} />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">{tc.course.name_ar}</h2>
                </div>

                <div className="mt-5 space-y-3">
                  {terms.map((term) => {
                    const isOpen = hasTermAccess(access, term.id);
                    const stats = summaries.find(
                      (s) => s.course_id === tc.course_id && s.term_id === term.id
                    );
                    const total = stats?.total_items ?? 0;
                    const done = stats?.completed_items ?? 0;
                    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

                    return (
                      <Link
                        key={term.id}
                        to={`/app/courses/${encodeURIComponent(tc.course_id)}?term=${encodeURIComponent(term.id)}`}
                        className="block rounded-xl border border-slate-200 bg-[#F8FAF8] p-3 transition-colors hover:border-[#187750]/50"
                      >
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-semibold text-slate-800">{term.name_ar}</span>
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-medium ${
                              isOpen ? 'text-[#187750]' : 'text-slate-500'
                            }`}
                          >
                            {isOpen ? (
                              <>
                                <Unlock className="h-3.5 w-3.5" />
                                <span>{AR.courses.openTerm}</span>
                              </>
                            ) : (
                              <>
                                <Lock className="h-3.5 w-3.5" />
                                <span>{AR.courses.lockedTerm}</span>
                              </>
                            )}
                          </span>
                        </div>

                        {isOpen ? (
                          <div className="mt-2">
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full bg-[#187750]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <p className="mt-1 text-[11px] text-slate-600 tabular-nums">
                              {total > 0 ? AR.courses.itemsProgress(done, total) : 'تصفح الدروس'}
                            </p>
                          </div>
                        ) : null}
                      </Link>
                    );
                  })}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
