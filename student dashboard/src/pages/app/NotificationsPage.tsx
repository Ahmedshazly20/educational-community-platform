import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCheck } from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  PageLoader,
} from '../../components/ui/Primitives';
import { useStudentApi } from '../../data/api-provider';
import type { NotificationRow } from '../../data/client';
import { queryKeys } from '../../data/query-keys';
import { triggerSessionReplacedIfApplicable, useSessionContext } from '../../features/auth/use-session';
import { AR } from '../../i18n/ar';
import { formatCairoDateTime } from '../../lib/format';

function resolveDeepLink(n: NotificationRow): string | null {
  if (n.kind === 'results_available') return '/app/results';
  if (n.kind === 'payment_approved') return '/app/courses';
  if (n.kind === 'payment_rejected') return '/app/payments';
  const route = n.data?.route;
  if (typeof route === 'string' && route.startsWith('/app')) return route;
  return null;
}

export function NotificationsPage() {
  const api = useStudentApi();
  const queryClient = useQueryClient();
  const sessionQuery = useSessionContext();
  const profile = sessionQuery.data?.profile;
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const notifQuery = useQuery({
    queryKey: queryKeys.notifications(page),
    queryFn: async () => {
      try {
        return await api.getNotifications(page, pageSize);
      } catch (err) {
        triggerSessionReplacedIfApplicable(err);
        throw err;
      }
    },
    enabled: Boolean(profile),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  // Refresh subscriptions & content when a payment approval notification is observed
  useEffect(() => {
    const items = notifQuery.data?.items ?? [];
    if (items.some((n) => n.kind === 'payment_approved')) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myExams });
      if (profile?.track_id) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.courseTermSummary(profile.track_id),
        });
      }
    }
  }, [notifQuery.data, queryClient, profile?.track_id]);

  const handleMarkOne = async (id: string) => {
    await api.markNotificationRead(id);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications(page) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.unreadNotificationsCount }),
    ]);
  };

  const handleMarkAll = async () => {
    await api.markAllNotificationsRead();
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications(page) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.unreadNotificationsCount }),
    ]);
  };

  if (notifQuery.isLoading) return <PageLoader />;
  if (notifQuery.isError) {
    return <ErrorBanner error={notifQuery.error} onRetry={() => void notifQuery.refetch()} />;
  }

  const items = notifQuery.data?.items ?? [];
  const total = notifQuery.data?.total ?? 0;
  const unreadCount = notifQuery.data?.unreadCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{AR.notifications.pageTitle}</h1>
          {unreadCount > 0 ? (
            <p className="mt-1 text-xs text-slate-600 tabular-nums">غير مقروء: {unreadCount}</p>
          ) : null}
        </div>
        {unreadCount > 0 ? (
          <Button variant="outline" onClick={() => void handleMarkAll()}>
            <CheckCheck className="h-4 w-4" />
            <span>{AR.notifications.markAllRead}</span>
          </Button>
        ) : null}
      </div>

      {items.length === 0 ? (
        <EmptyState title={AR.notifications.emptyNotifications} />
      ) : (
        <div className="space-y-3">
          {items.map((n) => {
            const deepLink = resolveDeepLink(n);
            const isUnread = n.read_at === null;
            return (
              <Card
                key={n.id}
                className={isUnread ? 'border-[#187750]/35 bg-[#F3FAF6]' : 'bg-white'}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">{n.title}</h2>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700">{n.body}</p>
                    <p className="mt-2 text-xs text-slate-500 tabular-nums">
                      {formatCairoDateTime(n.created_at)}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {deepLink ? (
                      <Link
                        to={deepLink}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        {AR.notifications.openLink}
                      </Link>
                    ) : null}

                    {isUnread ? (
                      <Button variant="secondary" onClick={() => void handleMarkOne(n.id)}>
                        <Check className="h-4 w-4" />
                        <span>{AR.notifications.markRead}</span>
                      </Button>
                    ) : null}
                  </div>
                </div>
              </Card>
            );
          })}

          {totalPages > 1 ? (
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {AR.notifications.prevPage}
              </Button>
              <span className="text-sm text-slate-600 tabular-nums">
                صفحة {page} من {totalPages}
              </span>
              <Button
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                {AR.notifications.nextPage}
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
