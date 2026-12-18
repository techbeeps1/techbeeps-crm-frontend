/**
 * Shared Dutch/European date (dd-mm-yyyy) and currency (EUR 1.234,56) formatters.
 */
import { roundToCents } from './moneyCalculator';

export function formatDateDDMMYYYY(value: unknown, fallback = '—'): string {
  if (!value) return fallback;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) return trimmed;
  }
  const d = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(d.getTime())) return fallback;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export function formatCurrencyEUR(value: unknown, includeSymbol = true): string {
  const num = Number(value);
  const safe = Number.isFinite(num) ? roundToCents(num) : 0;
  const formatted = new Intl.NumberFormat('nl-NL', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
  return includeSymbol ? `€ ${formatted}` : formatted;
}
