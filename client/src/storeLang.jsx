import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';

// Storefront language: 'en' (default) or 'bn'. Labels are written as pairs next to each other: t('Add to cart', 'কার্টে যোগ করুন').
// Kept apart from the admin language (admin/i18n/lang.jsx). The choice is remembered in this browser.
const KEY = 'store_lang';

const read = () => { try { return localStorage.getItem(KEY) === 'bn' ? 'bn' : 'en'; } catch { return 'en'; } };
const pick = (lang, en, bn) => (lang === 'bn' && bn != null ? bn : en);
// outside the provider: English and a switch that does nothing, so nothing crashes
const Ctx = createContext({ lang: 'en', setLang: () => {}, t: en => en });

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(read);
  const setLang = useCallback(l => { const v = l === 'bn' ? 'bn' : 'en'; setLangState(v); try { localStorage.setItem(KEY, v); } catch { /* the choice is just not remembered */ } }, []);
  const t = useCallback((en, bn) => pick(lang, en, bn), [lang]);
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  const admin = useLocation().pathname.startsWith('/admin');
  useEffect(() => { document.documentElement.lang = admin ? 'en' : lang; }, [lang, admin]); // the admin pages keep their own language
  useEffect(() => { /* keep a second tab in step */
    const on = e => { if (e.key === KEY) setLangState(e.newValue === 'bn' ? 'bn' : 'en'); };
    window.addEventListener('storage', on); return () => window.removeEventListener('storage', on);
  }, []);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** const { lang, setLang, t } = useLang();  then  t('Buy now', 'এখনই কিনুন') */
export const useLang = () => useContext(Ctx);
