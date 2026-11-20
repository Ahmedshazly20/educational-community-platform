import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { Button, Card, ErrorBanner } from '../../components/ui/Primitives';
import { useStudentApi } from '../../data/api-provider';
import { loginSchema, type LoginInput } from '../../data/client';
import { queryKeys } from '../../data/query-keys';
import { useSessionContext } from '../../features/auth/use-session';
import { AR } from '../../i18n/ar';
import { APP_CONFIG } from '../../lib/config';
import { getDeviceId, sanitizeNextPath } from '../../lib/device';
import { normalizeError } from '../../lib/errors';

interface DemoAccountInfo {
  id: string;
  label: string;
  phone: string;
  password: string;
}

export function LoginPage() {
  const api = useStudentApi();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const sessionQuery = useSessionContext();
  const [submitError, setSubmitError] = useState<unknown>(null);

  const nextTarget = sanitizeNextPath(searchParams.get('next'));

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: '', password: '' },
  });

  if (sessionQuery.data?.profile) {
    return <Navigate to={nextTarget} replace />;
  }

  const onSubmit = async (values: LoginInput) => {
    setSubmitError(null);
    try {
      const deviceId = getDeviceId();
      await api.signIn(values.phone, values.password, deviceId);
      await queryClient.invalidateQueries({ queryKey: queryKeys.session });
      navigate(nextTarget, { replace: true });
    } catch (err) {
      setSubmitError(normalizeError(err));
    }
  };

  const mockHook =
    APP_CONFIG.dataMode === 'mock' && typeof window !== 'undefined'
      ? (window as unknown as {
          __mock?: {
            getDemoAccounts?: () => DemoAccountInfo[];
            getStaffAccount?: () => { phone: string; password: string; label: string };
          };
        }).__mock
      : undefined;

  const demoAccounts = mockHook?.getDemoAccounts?.() ?? [];
  const staffAccount = mockHook?.getStaffAccount?.();

  return (
    <PublicLayout>
      <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <Card>
          <h1 className="text-2xl font-bold text-slate-900">{AR.auth.loginTitle}</h1>
          <p className="mt-1.5 text-sm text-slate-600">{AR.auth.loginSubtitle}</p>

          {submitError ? (
            <div className="mt-4">
              <ErrorBanner error={submitError} />
            </div>
          ) : null}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="login-phone" className="block text-sm font-medium text-slate-800">
                {AR.auth.phoneLabel}
              </label>
              <input
                id="login-phone"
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

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="block text-sm font-medium text-slate-800">
                  {AR.auth.passwordLabel}
                </label>
                <Link to="/forgot" className="text-xs font-medium text-[#187750] hover:underline">
                  {AR.auth.forgotLink}
                </Link>
              </div>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                {...register('password')}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900"
              />
              {errors.password ? (
                <p className="mt-1 text-xs text-red-700">{errors.password.message}</p>
              ) : null}
            </div>

            <Button type="submit" loading={isSubmitting} className="w-full">
              {AR.auth.submitLogin}
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-600">
            <Link to="/signup" className="font-semibold text-[#187750] hover:underline">
              {AR.auth.noAccount}
            </Link>
          </p>
        </Card>

        {APP_CONFIG.dataMode === 'mock' && demoAccounts.length > 0 ? (
          <Card className="mt-5 bg-slate-50">
            <p className="text-xs font-bold text-slate-700">{AR.auth.demoAccountsTitle}</p>
            <div className="mt-3 flex flex-col gap-1.5">
              {demoAccounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    setValue('phone', acc.phone);
                    setValue('password', acc.password);
                  }}
                  className="flex min-h-[40px] items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-start text-xs text-slate-700 hover:border-[#187750] hover:text-[#187750]"
                >
                  <span>{acc.label}</span>
                  <span dir="ltr" className="font-mono tabular-nums text-slate-500">
                    {acc.phone}
                  </span>
                </button>
              ))}
              {staffAccount ? (
                <button
                  type="button"
                  onClick={() => {
                    setValue('phone', staffAccount.phone);
                    setValue('password', staffAccount.password);
                  }}
                  className="flex min-h-[40px] items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-start text-xs text-slate-600 hover:border-red-400"
                >
                  <span>{staffAccount.label}</span>
                  <span dir="ltr" className="font-mono tabular-nums text-slate-500">
                    {staffAccount.phone}
                  </span>
                </button>
              ) : null}
            </div>
          </Card>
        ) : null}
      </div>
    </PublicLayout>
  );
}
