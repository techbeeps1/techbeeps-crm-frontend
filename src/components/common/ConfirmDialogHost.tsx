import React, { useEffect, useState } from 'react';
import AccessibleDialog from './AccessibleDialog';

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

type ConfirmRequest = {
  options: ConfirmOptions;
  resolve: (value: boolean) => void;
};

let dispatchConfirm: ((req: ConfirmRequest) => void) | null = null;

/**
 * Imperative styled replacement for browser `window.confirm(...)`.
 * Resolves to `true` if confirmed, `false` if cancelled or closed via Escape/backdrop.
 */
export function confirmAction(
  messageOrOptions: string | ConfirmOptions
): Promise<boolean> {
  const options: ConfirmOptions =
    typeof messageOrOptions === 'string'
      ? { message: messageOrOptions }
      : messageOrOptions;

  if (!dispatchConfirm) {
    // Fallback only if host is somehow unmounted (e.g. unit tests)
    return Promise.resolve(false);
  }

  return new Promise<boolean>((resolve) => {
    dispatchConfirm?.({ options, resolve });
  });
}

export const ConfirmDialogHost: React.FC = () => {
  const [current, setCurrent] = useState<ConfirmRequest | null>(null);

  useEffect(() => {
    dispatchConfirm = (req: ConfirmRequest) => setCurrent(req);
    return () => {
      if (dispatchConfirm) dispatchConfirm = null;
    };
  }, []);

  const handleClose = (result: boolean) => {
    if (current) {
      const resolver = current.resolve;
      setCurrent(null);
      resolver(result);
    }
  };

  if (!current) return null;

  const {
    title = 'Please Confirm',
    message,
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    danger = false,
  } = current.options;

  return (
    <AccessibleDialog
      open={Boolean(current)}
      onClose={() => handleClose(false)}
      title={title}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-5">
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {message}
        </p>
        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-strokedark">
          <button
            type="button"
            onClick={() => handleClose(false)}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={() => handleClose(true)}
            autoFocus
            className={`px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm transition-all cursor-pointer ${
              danger
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-primary hover:bg-primary/90'
            }`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </AccessibleDialog>
  );
};

export default ConfirmDialogHost;
