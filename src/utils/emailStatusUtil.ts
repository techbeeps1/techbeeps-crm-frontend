export interface EmailStatusMeta {
  code: string;
  label: string;
  badgeClass: string;
  isFailed: boolean;
  isDelivered: boolean;
}

/**
 * Maps Email outbox status codes to truthful CRM labels and badge styles.
 * "Delivered" is shown only when status === 'DELIVERED'; bounces/errors show as Failed.
 */
export function getEmailStatusMeta(rawStatus?: string | null): EmailStatusMeta {
  const code = String(rawStatus || 'SENT').trim().toUpperCase();
  switch (code) {
    case 'DELIVERED':
      return {
        code,
        label: 'Delivered',
        badgeClass:
          'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
        isFailed: false,
        isDelivered: true,
      };
    case 'FAILED':
      return {
        code,
        label: 'Failed (Bounced)',
        badgeClass:
          'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
        isFailed: true,
        isDelivered: false,
      };
    case 'BLOCKED_INVALID_VARIABLES':
      return {
        code,
        label: 'Blocked',
        badgeClass:
          'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
        isFailed: true,
        isDelivered: false,
      };
    case 'INTERCEPTED_DUPLICATE':
      return {
        code,
        label: 'Duplicate Skipped',
        badgeClass:
          'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
        isFailed: false,
        isDelivered: false,
      };
    case 'QUEUED':
      return {
        code,
        label: 'Queued',
        badgeClass:
          'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
        isFailed: false,
        isDelivered: false,
      };
    case 'SENT':
    default:
      return {
        code,
        label: 'Sent',
        badgeClass:
          'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
        isFailed: false,
        isDelivered: false,
      };
  }
}
