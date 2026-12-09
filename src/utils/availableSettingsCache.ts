import axios from 'axios';
import { apiPath } from '../../apiPath';

let cachedSettingsResponse: any = null;
let inflightSettingsPromise: Promise<any> | null = null;

/**
 * Fetches `/api/available-settings` once and caches the axios-like response object
 * (`{ status, data }`) in memory so concurrent/subsequent callers share a single
 * network request until invalidated.
 */
export async function getAvailableSettings(forceRefresh = false): Promise<any> {
  if (!forceRefresh && cachedSettingsResponse) {
    return cachedSettingsResponse;
  }

  if (!forceRefresh && inflightSettingsPromise) {
    return inflightSettingsPromise;
  }

  inflightSettingsPromise = axios
    .get(`${apiPath}/api/available-settings`)
    .then((res) => {
      cachedSettingsResponse = res;
      inflightSettingsPromise = null;
      return res;
    })
    .catch((err) => {
      inflightSettingsPromise = null;
      throw err;
    });

  return inflightSettingsPromise;
}

export function invalidateAvailableSettingsCache(): void {
  cachedSettingsResponse = null;
  inflightSettingsPromise = null;
}

export async function getDefaultVatBasis(): Promise<'inclusive' | 'exclusive'> {
  try {
    const res = await getAvailableSettings();
    const basis = res?.data?.defaultVatBasis;
    return basis === 'inclusive' ? 'inclusive' : 'exclusive';
  } catch {
    return 'exclusive';
  }
}
