import { useEffect, useState } from 'react';

export type SupportedLanguage = 'en' | 'nl';

const STORAGE_KEY = 'appLanguage';
const EVENT_NAME = 'app-language-changed';

export const OFFICE_TRANSLATIONS: Record<SupportedLanguage, Record<string, string>> = {
  en: {
    Dashboard: 'Dashboard',
    Leads: 'Leads',
    Lead: 'Lead',
    Customers: 'Customers',
    Valuation: 'Valuation',
    Quotes: 'Quotes',
    Jobs: 'Jobs',
    Planning: 'Planning',
    Invoices: 'Invoices',
    Task: 'Task',
    Tasks: 'Tasks',
    Resources: 'Resources',
    Claims: 'Claims',
    HRM: 'HRM',
    Settings: 'Settings',
    Chat: 'Chat',
    Save: 'Save',
    Cancel: 'Cancel',
    Delete: 'Delete',
    Edit: 'Edit',
    Search: 'Search',
    Add: 'Add',
    Close: 'Close',
    Loading: 'Loading...',
  },
  nl: {
    Dashboard: 'Dashboard',
    Leads: 'Leads',
    Lead: 'Lead',
    Customers: 'Klanten',
    Valuation: 'Taxatie',
    Quotes: 'Offertes',
    Jobs: 'Opdrachten',
    Planning: 'Planning',
    Invoices: 'Facturen',
    Task: 'Taak',
    Tasks: 'Taken',
    Resources: 'Middelen',
    Claims: 'Schadeclaims',
    HRM: 'HRM',
    Settings: 'Instellingen',
    Chat: 'Chat',
    Save: 'Opslaan',
    Cancel: 'Annuleren',
    Delete: 'Verwijderen',
    Edit: 'Bewerken',
    Search: 'Zoeken',
    Add: 'Toevoegen',
    Close: 'Sluiten',
    Loading: 'Laden...',
  },
};

export function normalizeLanguage(val?: string | null): SupportedLanguage {
  const s = String(val || '').trim().toLowerCase();
  if (s === 'nl' || s === 'dutch' || s === 'nederlands') return 'nl';
  return 'en';
}

export function getAppLanguage(): SupportedLanguage {
  try {
    return normalizeLanguage(localStorage.getItem(STORAGE_KEY));
  } catch {
    return 'en';
  }
}

export function setAppLanguage(lang: string | SupportedLanguage): SupportedLanguage {
  const normalized = normalizeLanguage(lang);
  try {
    localStorage.setItem(STORAGE_KEY, normalized);
  } catch {
    // ignore storage errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = normalized;
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: normalized }));
  }
  return normalized;
}

export function translate(key: string, lang: SupportedLanguage = getAppLanguage()): string {
  return OFFICE_TRANSLATIONS[lang]?.[key] || OFFICE_TRANSLATIONS.en[key] || key;
}

export function useTranslation() {
  const [lang, setLang] = useState<SupportedLanguage>(() => getAppLanguage());

  useEffect(() => {
    document.documentElement.lang = lang;
    const onChange = (e: Event) => {
      const next = (e as CustomEvent<SupportedLanguage>).detail || getAppLanguage();
      setLang(next);
    };
    window.addEventListener(EVENT_NAME, onChange);
    return () => window.removeEventListener(EVENT_NAME, onChange);
  }, [lang]);

  return {
    lang,
    setLanguage: setAppLanguage,
    t: (key: string) => translate(key, lang),
  };
}
