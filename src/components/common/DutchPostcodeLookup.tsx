import React from 'react';
import { lookupDutchAddress } from '../../utils/dutchAddressLookup';

export interface LookupStatus {
  type: 'success' | 'info';
  text: string;
}

export interface RunDutchLookupOptions {
  watch: (name?: string) => any;
  setValue: (name: string, value: any, options?: any) => void;
  prefix?: string;
  setStatus?: (status: LookupStatus | null) => void;
  defaultCountry?: string;
}

/**
 * Shared Dutch Postcode + House Number lookup helper for react-hook-form address forms.
 * Supports both flat field names (`postcode`, `houseNumber`, `street`, `city`, `country`)
 * and prefixed nested field names (`${prefix}.postcode`, etc.).
 */
export async function runDutchAddressLookup({
  watch,
  setValue,
  prefix = '',
  setStatus,
  defaultCountry = 'Netherlands',
}: RunDutchLookupOptions): Promise<void> {
  const key = (field: string) => (prefix ? `${prefix}.${field}` : field);
  const rawPostcode = watch(key('postcode')) || '';
  const houseNumber = watch(key('houseNumber')) || '';
  const addition = watch(key('addition')) || '';
  const country = watch(key('country')) || defaultCountry;

  if (!rawPostcode || !houseNumber) return;

  if (setStatus) setStatus(null);
  try {
    const res = await lookupDutchAddress({
      postcode: rawPostcode,
      houseNumber,
      addition,
      country,
    });
    if (res.success && res.street && res.city) {
      setValue(key('street'), res.street, { shouldValidate: true, shouldDirty: true });
      setValue(key('city'), res.city, { shouldValidate: true, shouldDirty: true });
      if (!watch(key('country'))) {
        setValue(key('country'), defaultCountry, { shouldValidate: true, shouldDirty: true });
      }
      if (setStatus) {
        setStatus({ type: 'success', text: `Auto-filled: ${res.street}, ${res.city}` });
      }
    } else if (res.message) {
      if (setStatus) {
        setStatus({ type: 'info', text: res.message });
      }
    }
  } catch {
    if (setStatus) {
      setStatus({ type: 'info', text: 'Lookup unavailable; manual entry enabled.' });
    }
  }
}

export const LookupStatusBadge: React.FC<{ status: LookupStatus | null }> = ({ status }) => {
  if (!status?.text) return null;
  const isSuccess = status.type === 'success';
  return (
    <p
      role="status"
      className={`text-[11px] font-medium mt-1 ${
        isSuccess
          ? 'text-emerald-600 dark:text-emerald-400'
          : 'text-amber-600 dark:text-amber-400'
      }`}
    >
      {status.text}
    </p>
  );
};

export default LookupStatusBadge;
