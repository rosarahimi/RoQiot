import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

/** Localisation scaffold. English is complete; ar/fa carry the shell strings and fall back to English.
 *  Add keys per locale; direction is applied to <html dir>. Content translation is a later phase. */
export type Locale = 'en' | 'ar' | 'fa'
export const RTL: Locale[] = ['ar', 'fa']
type Dict = Record<string, string>
const en: Dict = {
  'nav.home': 'Home', 'nav.robots': 'Robots', 'nav.studio': 'Robot Studio', 'nav.research': 'Research', 'nav.projects': 'Projects',
  'nav.media': 'Media', 'nav.partners': 'Partners', 'nav.support': 'Support', 'nav.about': 'About', 'nav.contact': 'Contact',
  'cta.explore': 'Explore Robots', 'cta.build': 'Build Your Robot', 'nav.signin': 'Sign in', 'nav.dashboard': 'Dashboard',
}
const ar: Dict = { 'nav.home': 'الرئيسية', 'nav.robots': 'الروبوتات', 'nav.studio': 'استوديو الروبوت', 'nav.research': 'الأبحاث', 'nav.projects': 'المشاريع', 'nav.media': 'الوسائط', 'nav.partners': 'الشركاء', 'nav.support': 'الدعم', 'nav.about': 'من نحن', 'nav.contact': 'تواصل معنا', 'cta.explore': 'استكشف الروبوتات', 'cta.build': 'صمّم روبوتك', 'nav.signin': 'تسجيل الدخول', 'nav.dashboard': 'لوحة التحكم' }
const fa: Dict = { 'nav.home': 'خانه', 'nav.robots': 'ربات‌ها', 'nav.studio': 'استودیو ربات', 'nav.research': 'پژوهش', 'nav.projects': 'پروژه‌ها', 'nav.media': 'رسانه', 'nav.partners': 'شرکا', 'nav.support': 'پشتیبانی', 'nav.about': 'درباره', 'nav.contact': 'تماس', 'cta.explore': 'کاوش ربات‌ها', 'cta.build': 'ربات خود را بسازید', 'nav.signin': 'ورود', 'nav.dashboard': 'داشبورد' }
const dicts: Record<Locale, Dict> = { en, ar, fa }
const Ctx = createContext<{ locale: Locale; setLocale: (l: Locale) => void; t: (k: string) => string }>({ locale: 'en', setLocale() {}, t: k => k })
export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(() => (localStorage.getItem('roqiot.locale') as Locale) || 'en')
  useEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dir = RTL.includes(locale) ? 'rtl' : 'ltr'
    localStorage.setItem('roqiot.locale', locale)
  }, [locale])
  const value = useMemo(() => ({ locale, setLocale, t: (k: string) => dicts[locale][k] ?? en[k] ?? k }), [locale])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
export const useI18n = () => useContext(Ctx)
