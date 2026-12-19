import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { LANGUAGES, translations } from '../i18n/translations';

const LanguageContext = createContext(null);
const LANG_STORAGE_KEY = 'rms_language';

function lookup(obj, key) {
  return key.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved && translations[saved]) return saved;
    return 'en';
  });

  useEffect(() => {
    localStorage.setItem(LANG_STORAGE_KEY, language);
    document.documentElement.lang = language === 'hi' ? 'hi' : 'en';
  }, [language]);

  const setLanguage = useCallback((code) => {
    if (translations[code]) {
      setLanguageState(code);
    }
  }, []);

  const t = useCallback(
    (key, params = null) => {
      let text =
        lookup(translations[language], key) ??
        lookup(translations.en, key) ??
        key;

      if (params && typeof text === 'string') {
        Object.entries(params).forEach(([k, v]) => {
          text = text.replaceAll(`{${k}}`, v ?? '');
        });
      }
      return text;
    },
    [language]
  );

  return (
    <LanguageContext.Provider value={{ language, setLanguage, languages: LANGUAGES, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
