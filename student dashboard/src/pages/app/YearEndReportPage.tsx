import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText } from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  PageLoader,
} from '../../components/ui/Primitives';
import { useStudentApi } from '../../data/api-provider';
import { queryKeys } from '../../data/query-keys';
import { useSessionContext } from '../../features/auth/use-session';
import { AR } from '../../i18n/ar';
import { normalizeError } from '../../lib/errors';
import { formatCairoDate } from '../../lib/format';

export function YearEndReportPage() {
  const api = useStudentApi();
  const sessionQuery = useSessionContext();
  const profile = sessionQuery.data?.profile;
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  const reportsQuery = useQuery({
    queryKey: queryKeys.yearEndReports,
    queryFn: () => api.getYearEndReports(),
    enabled: Boolean(profile),
  });

  if (reportsQuery.isLoading) return <PageLoader />;
  if (reportsQuery.isError) {
    return <ErrorBanner error={reportsQuery.error} onRetry={() => void reportsQuery.refetch()} />;
  }

  const reports = reportsQuery.data ?? [];

  const handleDownload = async (pdfPath: string) => {
    setDownloadNotice(null);
    try {
      const url = await api.getReportUrl(pdfPath);
      window.location.assign(url);
    } catch (err) {
      const norm = normalizeError(err);
      setDownloadNotice(norm.code === 'NOT_WIRED' ? AR.report.notWiredNotice : norm.message);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">{AR.report.pageTitle}</h1>

      {reports.length === 0 ? (
        <EmptyState title={AR.report.noReport} actionLabel={AR.nav.home} actionTo="/app" />
      ) : (
        <div className="space-y-4">
          {reports.map((rep) => (
            <Card key={rep.id} className="space-y-4">
              <div className="flex items-start gap-3">
                <FileText className="mt-1 h-6 w-6 shrink-0 text-[#187750]" />
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {AR.report.academicYearLabel}: {rep.academic_year}
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 tabular-nums">
                    {AR.report.generatedAtLabel}: {formatCairoDate(rep.generated_at)}
                  </p>
                </div>
              </div>

              {rep.details_deleted_at ? (
                <p className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700">
                  {AR.report.detailsDeletedNotice}
                </p>
              ) : null}

              {downloadNotice ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm font-medium text-amber-900">
                  {downloadNotice}
                </p>
              ) : null}

              <Button onClick={() => void handleDownload(rep.pdf_path)}>
                <Download className="h-4 w-4" />
                <span>{AR.report.downloadBtn}</span>
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
