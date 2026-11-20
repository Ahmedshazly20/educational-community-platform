import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Copy, Lock, RefreshCw, ShieldAlert } from 'lucide-react';
import { create } from 'zustand';
import { AR } from '../../i18n/ar';
import { normalizeError } from '../../lib/errors';

interface ToastItem {
  id: string;
  tone: 'success' | 'error' | 'info';
  text: string;
}

interface ToastStore {
  toasts: ToastItem[];
  push: (text: string, tone?: ToastItem['tone']) => void;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  push: (text, tone = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    set((s) => ({ toasts: [...s.toasts, { id, tone, text }] }));
    window.setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 4500);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export function ToastContainer() {
  const { toasts, dismiss } = useToastStore();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 left-4 right-4 z-50 flex flex-col gap-2 sm:bottom-6 sm:left-6 sm:right-auto sm:w-96"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-md ${
            t.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : t.tone === 'info'
                ? 'border-slate-200 bg-white text-slate-900'
                : 'border-[#187750]/25 bg-[#F3FAF6] text-[#11593C]'
          }`}
        >
          <span className="flex items-center gap-2">
            {t.tone === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{t.text}</span>
          </span>
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            className="min-h-[36px] px-2 text-xs text-slate-500 hover:text-slate-900"
          >
            {AR.common.close}
          </button>
        </div>
      ))}
    </div>
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
  loading?: boolean;
}

export function Button({
  variant = 'primary',
  loading = false,
  className = '',
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  const variants = {
    primary: 'bg-[#187750] text-white hover:bg-[#125C3E] border border-transparent',
    secondary: 'bg-[#E8F5EF] text-[#125C3E] hover:bg-[#D5ECE1] border border-[#187750]/20',
    outline: 'bg-white text-slate-800 hover:bg-slate-50 border border-slate-300',
    danger: 'bg-red-600 text-white hover:bg-red-700 border border-transparent',
    ghost: 'bg-transparent text-slate-700 hover:bg-slate-100 border border-transparent',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      {...rest}
    >
      {loading ? <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 ${className}`}>
      {children}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200/70 ${className}`} aria-hidden="true" />;
}

export function PageLoader({ label = AR.common.loading }: { label?: string }) {
  return (
    <div className="space-y-4 py-6" role="status" aria-label={label}>
      <Skeleton className="h-8 w-56" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-36 w-full" />
      </div>
    </div>
  );
}

export function ErrorBanner({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  const pushToast = useToastStore((s) => s.push);
  const appErr = normalizeError(error);

  const handleCopyCode = () => {
    const code = appErr.rawCode || appErr.code;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(code);
      pushToast(`${AR.common.copied}: ${code}`, 'info');
    }
  };

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
        <div>
          <p className="font-semibold">{AR.common.errorTitle}</p>
          <p className="mt-1 text-sm text-red-800">{appErr.message}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {appErr.rawCode ? (
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-red-300 bg-white px-3 py-2 text-xs font-medium text-red-900 hover:bg-red-100"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>{AR.common.copyCode}</span>
          </button>
        ) : null}
        {onRetry ? (
          <Button variant="outline" onClick={onRetry}>
            <RefreshCw className="h-4 w-4" />
            <span>{AR.common.retry}</span>
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
}) {
  return (
    <Card className="py-12 text-center">
      <p className="text-base font-semibold text-slate-900">{title}</p>
      {description ? <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">{description}</p> : null}
      {actionLabel && actionTo ? (
        <div className="mt-5">
          <Link
            to={actionTo}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#187750] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#125C3E]"
          >
            {actionLabel}
          </Link>
        </div>
      ) : null}
      {actionLabel && onAction ? (
        <div className="mt-5">
          <Button onClick={onAction}>{actionLabel}</Button>
        </div>
      ) : null}
    </Card>
  );
}

export function PaywallPanel({
  termId,
  termName,
  priceEgp,
}: {
  termId: string;
  termName?: string;
  priceEgp: number | null;
}) {
  return (
    <Card className="border-[#187750]/25 bg-[#F3FAF6]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#187750] border border-[#187750]/20">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {termName ? `${AR.access.paywallTitle} (${termName})` : AR.access.paywallTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-700">{AR.access.paywallBody}</p>
            <p className="mt-2 text-sm font-semibold text-[#125C3E] tabular-nums">
              {priceEgp !== null ? AR.access.paywallPrice(priceEgp) : AR.access.paywallNoPrice}
            </p>
          </div>
        </div>
        <Link
          to={`/app/subscribe?term=${encodeURIComponent(termId)}`}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-[#187750] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#125C3E]"
        >
          {AR.access.paywallCta}
        </Link>
      </div>
    </Card>
  );
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class RouteErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="mx-auto max-w-2xl px-4 py-12">
          <ErrorBanner
            error={this.state.error}
            onRetry={() => this.setState({ error: null })}
          />
        </div>
      );
    }
    return this.props.children;
  }
}
