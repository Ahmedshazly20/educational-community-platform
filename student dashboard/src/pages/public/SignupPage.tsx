import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { Button, Card, ErrorBanner, PageLoader, useToastStore } from '../../components/ui/Primitives';
import { useStudentApi } from '../../data/api-provider';
import { signupSchema, type SignupInput } from '../../data/client';
import { queryKeys } from '../../data/query-keys';
import { useReferenceData, useSessionContext } from '../../features/auth/use-session';
import { AR } from '../../i18n/ar';
import { getDeviceId } from '../../lib/device';
import { normalizeError } from '../../lib/errors';

export function SignupPage() {
  const api = useStudentApi();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const sessionQuery = useSessionContext();
  const refQuery = useReferenceData();
  const [submitError, setSubmitError] = useState<unknown>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      full_name: '',
      phone: '',
      password: '',
      confirm_password: '',
      governorate_id: '',
      administration_id: '',
      track_id: '',
      guardian_phone: '',
      accept_terms: false,
    },
  });

  const selectedGovId = watch('governorate_id');

  // Clear educational administration whenever governorate changes
  useEffect(() => {
    setValue('administration_id', '');
  }, [selectedGovId, setValue]);

  if (sessionQuery.data?.profile) {
    return <Navigate to="/app" replace />;
  }

  const refData = refQuery.data;
  const filteredAdministrations =
    refData?.administrations.filter(
      (a) => a.governorate_id === selectedGovId && a.is_active
    ) ?? [];

  const activeStages = refData?.stages.filter((s) => s.is_active) ?? [];
  const activeTracks = refData?.tracks.filter((t) => t.is_active) ?? [];

  const onSubmit = async (values: SignupInput) => {
    setSubmitError(null);
    try {
      const deviceId = getDeviceId();
      const profile = await api.signUp({
        full_name: values.full_name,
        phone: values.phone,
        password: values.password,
        governorate_id: values.governorate_id,
        administration_id: values.administration_id || '',
        track_id: values.track_id,
        guardian_phone: values.guardian_phone || '',
        device_id: deviceId,
      });

      await queryClient.invalidateQueries({ queryKey: queryKeys.session });
      const trialExpired = new Date(profile.trial_ends_at).getTime() <= Date.now();
      if (trialExpired) {
        pushToast(AR.auth.noTrialBanner, 'info');
        navigate('/app/subscribe', { replace: true });
      } else {
        navigate('/app', { replace: true });
      }
    } catch (err) {
      setSubmitError(normalizeError(err));
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
        {refQuery.isLoading ? (
          <PageLoader />
        ) : refQuery.isError ? (
          <ErrorBanner error={refQuery.error} onRetry={() => void refQuery.refetch()} />
        ) : (
          <Card>
            <h1 className="text-2xl font-bold text-slate-900">{AR.auth.signupTitle}</h1>
            <p className="mt-1.5 text-sm text-slate-600">{AR.auth.signupSubtitle}</p>

            {submitError ? (
              <div className="mt-4">
                <ErrorBanner error={submitError} />
              </div>
            ) : null}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
              <div>
                <label htmlFor="full_name" className="block text-sm font-medium text-slate-800">
                  {AR.auth.fullNameLabel}
                </label>
                <input
                  id="full_name"
                  type="text"
                  autoComplete="name"
                  {...register('full_name')}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900"
                />
                {errors.full_name ? (
                  <p className="mt-1 text-xs text-red-700">{errors.full_name.message}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="phone" className="block text-sm font-medium text-slate-800">
                  {AR.auth.phoneLabel}
                </label>
                <input
                  id="phone"
                  type="tel"
                  inputMode="numeric"
                  dir="ltr"
                  placeholder={AR.auth.phonePlaceholder}
                  {...register('phone')}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-left text-sm text-slate-900 tabular-nums"
                />
                {errors.phone ? (
                  <p className="mt-1 text-xs text-red-700">{errors.phone.message}</p>
                ) : null}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="password" className="block text-sm font-medium text-slate-800">
                    {AR.auth.passwordLabel}
                  </label>
                  <input
                    id="password"
                    type="password"
                    autoComplete="new-password"
                    {...register('password')}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900"
                  />
                  {errors.password ? (
                    <p className="mt-1 text-xs text-red-700">{errors.password.message}</p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="confirm_password"
                    className="block text-sm font-medium text-slate-800"
                  >
                    {AR.auth.confirmPasswordLabel}
                  </label>
                  <input
                    id="confirm_password"
                    type="password"
                    autoComplete="new-password"
                    {...register('confirm_password')}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900"
                  />
                  {errors.confirm_password ? (
                    <p className="mt-1 text-xs text-red-700">{errors.confirm_password.message}</p>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="governorate_id"
                    className="block text-sm font-medium text-slate-800"
                  >
                    {AR.auth.governorateLabel}
                  </label>
                  <select
                    id="governorate_id"
                    {...register('governorate_id')}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  >
                    <option value="">اختر المحافظة</option>
                    {refData?.governorates.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name_ar}
                      </option>
                    ))}
                  </select>
                  {errors.governorate_id ? (
                    <p className="mt-1 text-xs text-red-700">{errors.governorate_id.message}</p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="administration_id"
                    className="block text-sm font-medium text-slate-800"
                  >
                    {AR.auth.administrationLabel}
                  </label>
                  <select
                    id="administration_id"
                    disabled={!selectedGovId}
                    {...register('administration_id')}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 disabled:bg-slate-100"
                  >
                    <option value="">بدون تحديد</option>
                    {filteredAdministrations.map((adm) => (
                      <option key={adm.id} value={adm.id}>
                        {adm.name_ar}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="track_id" className="block text-sm font-medium text-slate-800">
                  {AR.auth.trackLabel}
                </label>
                <select
                  id="track_id"
                  {...register('track_id')}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="">اختر الشعبة الدراسية</option>
                  {activeStages.map((stage) => (
                    <optgroup key={stage.id} label={stage.name_ar}>
                      {activeTracks
                        .filter((t) => t.stage_id === stage.id)
                        .map((track) => (
                          <option key={track.id} value={track.id}>
                            {track.name_ar}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
                {errors.track_id ? (
                  <p className="mt-1 text-xs text-red-700">{errors.track_id.message}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="guardian_phone" className="block text-sm font-medium text-slate-800">
                  {AR.auth.guardianPhoneLabel}
                </label>
                <input
                  id="guardian_phone"
                  type="tel"
                  inputMode="numeric"
                  dir="ltr"
                  placeholder={AR.auth.phonePlaceholder}
                  {...register('guardian_phone')}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-left text-sm text-slate-900 tabular-nums"
                />
                {errors.guardian_phone ? (
                  <p className="mt-1 text-xs text-red-700">{errors.guardian_phone.message}</p>
                ) : null}
              </div>

              <div className="flex items-start gap-2.5 pt-1">
                <input
                  id="accept_terms"
                  type="checkbox"
                  {...register('accept_terms')}
                  className="mt-1 h-5 w-5 rounded border-slate-300 accent-[#187750]"
                />
                <label htmlFor="accept_terms" className="text-sm text-slate-700">
                  {AR.auth.termsConsent} (
                  <Link to="/terms" target="_blank" className="text-[#187750] underline">
                    {AR.landing.footerTerms}
                  </Link>{' '}
                  ·{' '}
                  <Link to="/privacy" target="_blank" className="text-[#187750] underline">
                    {AR.landing.footerPrivacy}
                  </Link>
                  )
                </label>
              </div>
              {errors.accept_terms ? (
                <p className="text-xs text-red-700">{errors.accept_terms.message}</p>
              ) : null}

              <Button type="submit" loading={isSubmitting} className="w-full">
                {AR.auth.submitSignup}
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-slate-600">
              <Link to="/login" className="font-semibold text-[#187750] hover:underline">
                {AR.auth.hasAccount}
              </Link>
            </p>
          </Card>
        )}
      </div>
    </PublicLayout>
  );
}
