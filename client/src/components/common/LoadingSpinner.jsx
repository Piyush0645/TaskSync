import { Loader2 } from 'lucide-react';

export function LoadingSpinner({ fullScreen = false, label = 'Loading...' }) {
  if (fullScreen) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-slate-950">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p>
      </div>
    );
  }
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-slate-500 dark:text-slate-400">
      <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}
