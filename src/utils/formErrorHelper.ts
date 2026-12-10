import { toast } from 'react-toastify';

export interface FlatFormError {
  path: string;
  message: string;
}

/**
 * Recursively flattens a react-hook-form `errors` object into `{ path, message }[]`.
 */
export function flattenFormErrors(errors: Record<string, any> | undefined, prefix = ''): FlatFormError[] {
  if (!errors || typeof errors !== 'object') return [];
  const result: FlatFormError[] = [];

  for (const [key, val] of Object.entries(errors)) {
    if (!val || typeof val !== 'object') continue;
    const currentPath = prefix ? `${prefix}.${key}` : key;
    if (typeof val.message === 'string' && val.message.trim()) {
      result.push({ path: currentPath, message: val.message.trim() });
    } else if (val.type && !val.ref) {
      result.push({ path: currentPath, message: `${key} is invalid or required` });
    } else {
      result.push(...flattenFormErrors(val, currentPath));
    }
  }
  return result;
}

/**
 * Shows a toast summary of validation errors and scrolls/focuses the first invalid field.
 */
export function handleFormValidationErrors(errors: Record<string, any>): FlatFormError[] {
  const flat = flattenFormErrors(errors);
  if (flat.length === 0) return flat;

  const preview = flat
    .slice(0, 3)
    .map((e) => e.message)
    .join(' • ');
  const suffix = flat.length > 3 ? ` (+${flat.length - 3} more)` : '';
  toast.error(`Please fix ${flat.length} field${flat.length > 1 ? 's' : ''}: ${preview}${suffix}`, {
    autoClose: 4000,
  });

  if (typeof document !== 'undefined') {
    requestAnimationFrame(() => {
      const firstPath = flat[0]?.path;
      const byName = firstPath
        ? (document.querySelector(`[name="${CSS.escape(firstPath)}"]`) as HTMLElement | null)
        : null;
      const target =
        byName ||
        (document.querySelector('[aria-invalid="true"], .border-rose-500, .border-red-500, .text-rose-500, [role="alert"]') as HTMLElement | null);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (typeof target.focus === 'function') {
          try {
            target.focus({ preventScroll: true });
          } catch {
            // ignore non-focusable elements
          }
        }
      }
    });
  }

  return flat;
}
