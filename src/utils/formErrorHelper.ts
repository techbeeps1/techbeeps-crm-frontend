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

export interface HandleFormValidationOptions {
  fallbackMessage?: string;
}

function isElementVisible(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el instanceof HTMLInputElement && el.type === 'hidden') return false;
  if (typeof window !== 'undefined') {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
  }
  return el.getClientRects().length > 0;
}

function findVisibleBySelector(selector: string): HTMLElement | null {
  try {
    const matches = document.querySelectorAll(selector);
    for (const el of Array.from(matches)) {
      if (isElementVisible(el)) return el;
    }
  } catch {
    // ignore invalid CSS selectors
  }
  return null;
}

function findFirstVisibleErrorTarget(flat: FlatFormError[]): HTMLElement | null {
  for (const err of flat) {
    if (!err.path) continue;
    const escaped = CSS.escape(err.path);
    const byDataAttr = findVisibleBySelector(`[data-field-name="${escaped}"]`);
    if (byDataAttr) return byDataAttr;

    const byName = findVisibleBySelector(`[name="${escaped}"]`);
    if (byName) return byName;
  }

  return findVisibleBySelector(
    '[aria-invalid="true"], .border-rose-500, .border-red-500, .text-rose-500, [role="alert"]'
  );
}

/**
 * Shows a toast summary of validation errors and scrolls/focuses the first visible invalid field.
 */
export function handleFormValidationErrors(
  errors: Record<string, any>,
  options?: HandleFormValidationOptions
): FlatFormError[] {
  const flat = flattenFormErrors(errors);
  if (flat.length === 0) {
    if (options?.fallbackMessage) {
      toast.error(options.fallbackMessage, { autoClose: 4000 });
    }
    return flat;
  }

  const preview = flat
    .slice(0, 3)
    .map((e) => e.message)
    .join(' • ');
  const suffix = flat.length > 3 ? ` (+${flat.length - 3} more)` : '';
  toast.error(`Please fix ${flat.length} field${flat.length > 1 ? 's' : ''}: ${preview}${suffix}`, {
    autoClose: 4000,
  });

  if (typeof document !== 'undefined') {
    // Wait two animation frames so React finishes rendering [role="alert"] and error classes before scrolling.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const target = findFirstVisibleErrorTarget(flat);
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
    });
  }

  return flat;
}
