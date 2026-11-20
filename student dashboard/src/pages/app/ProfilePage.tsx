import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { LogOut, MessageCircle } from 'lucide-react';
import {
  Button,
  Card,
  ErrorBanner,
  PageLoader,
  useToastStore,
} from '../../components/ui/Primitives';
import { useStudentApi } from '../../data/api-provider';
import { profileUpdateSchema, type ProfileUpdateInput } from '../../data/client';
import { queryKeys } from '../../data/query-keys';
import {
  triggerSessionReplacedIfApplicable,
  useAccessState,
  useLogout,
  useReferenceData,
  useSessionContext,
} from '../../features/auth/use-session';
import { AR } from '../../i18n/ar';
import { getSupportWhatsappUrl } from '../../lib/config';
import { normalizeError } from '../../lib/errors';
import { formatCairoDate } from '../../lib/format';

export function ProfilePage() {
  const api = useStudentApi();
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const sessionQuery = useSessionContext();
  const refQuery = useReferenceData();
  const { access } = useAccessState();
  const logout = useLogout();
  const profile = sessionQuery.data?.profile;
  const [saveError, setSaveError] = useState<unknown>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProfileUpdateInput>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: {
      full_name: profile?.full_name ?? '',
      guardian_phone: profile?.guardian_phone ?? '',
    },
  });

  useEffect(() => {
    if (profile) {
      reset({
        full_name: profile.full_name,
        guardian_phone: profile.guardian_phone ?? '',
      });
    }
  }, [profile, reset]);

  if (!profile || refQuery.isLoading) return <PageLoader />;

  const ref = refQuery.data;
  const govName = ref?.governorates.find((g) => g.id === profile.governorate_id)?.name_ar ?? '—';
  const adminName =
    ref?.administrations.find((a) => a.id === profile.administration_id)?.name_ar ?? 'غير محدد';
  const track = ref?.tracks.find((t) => t.id === profile.track_id);
  const stageName = ref?.stages.find((s) => s.id === track?.stage_id)?.name_ar ?? '';

  const onSubmit = async (values: ProfileUpdateInput) => {
    setSaveError(null);
    try {
      await api.updateProfile({
        full_name: values.full_name,
        guardian_phone: values.guardian_phone || null,
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.session });
      pushToast(AR.profile.savedToast, 'success');
    } catch (err) {
      if (triggerSessionReplacedIfApplicable(err)) return;
      setSaveError(normalizeError(err));
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">{AR.profile.pageTitle}</h1>

      <Card>
        <h2 className="text-base font-bold text-slate-900">{AR.profile.editableSection}</h2>
        {saveError ? (
          <div className="mt-3">
            <ErrorBanner error={saveError} />
          </div>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4" noValidate>
          <div>
            <label htmlFor="profile-name" className="block text-sm font-medium text-slate-800">
              {AR.auth.fullNameLabel}
            </label>
            <input
              id="profile-name"
              type="text"
              {...register('full_name')}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm"
            />
            {errors.full_name ? (
              <p className="mt-1 text-xs text-red-700">{errors.full_name.message}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="profile-guardian" className="block text-sm font-medium text-slate-800">
              {AR.auth.guardianPhoneLabel}
            </label>
            <input
              id="profile-guardian"
              type="tel"
              dir="ltr"
              placeholder={AR.auth.phonePlaceholder}
              {...register('guardian_phone')}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-left text-sm tabular-nums"
            />
            {errors.guardian_phone ? (
              <p className="mt-1 text-xs text-red-700">{errors.guardian_phone.message}</p>
            ) : null}
          </div>

          <Button type="submit" loading={isSubmitting}>
            {AR.profile.saveBtn}
          </Button>
        </form>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-base font-bold text-slate-900">{AR.profile.readonlySection}</h2>

        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-slate-500">{AR.auth.phoneLabel}</dt>
            <dd dir="ltr" className="mt-1 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {profile.phone}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">{AR.auth.governorateLabel}</dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">{govName}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">الإدارة التعليمية</dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">{adminName}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">{AR.auth.trackLabel}</dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              {stageName ? `${stageName} — ` : ''}
              {track?.name_ar ?? '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">حالة الاشتراك</dt>
            <dd className="mt-1 text-sm font-semibold text-[#187750]">
              {access?.statusBadgeText ?? '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">{AR.profile.createdAtLabel}</dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
              {formatCairoDate(profile.created_at)}
            </dd>
          </div>
        </dl>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-600">{AR.profile.changeSupportNote}</p>
          <a
            href={getSupportWhatsappUrl(`مرحبًا، أرغب في تعديل بيانات حسابي (${profile.phone})`)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <MessageCircle className="h-4 w-4 text-[#187750]" />
            <span>{AR.profile.supportWhatsappBtn}</span>
          </a>
        </div>
      </Card>

      <div className="flex justify-end">
        <Button variant="outline" onClick={() => void logout()}>
          <LogOut className="h-4 w-4" />
          <span>{AR.nav.logout}</span>
        </Button>
      </div>
    </div>
  );
}
