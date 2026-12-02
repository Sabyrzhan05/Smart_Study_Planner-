'use client';

import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useToast } from '@/store/toast';

export default function Toaster() {
  const { toasts, dismiss } = useToast();
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="flex items-start gap-3 rounded-lg border border-line bg-card px-4 py-3 shadow-lg">
          {t.tone === 'success' && <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-done" />}
          {t.tone === 'error' && <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-alert" />}
          {t.tone === 'info' && <Info className="mt-0.5 h-5 w-5 shrink-0 text-ink-soft" />}
          <p className="flex-1 text-sm">{t.message}</p>
          <button onClick={() => dismiss(t.id)} className="text-ink-faint hover:text-ink" aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
