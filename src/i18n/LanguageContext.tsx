import { createContext, useContext, useState, useEffect, useMemo, ReactNode } from 'react'
import * as SecureStore from 'expo-secure-store'
import translations from './translations'
import type { Language, TranslationKey } from './translations'

const STORAGE_KEY = 'app_lang'
const VALID_LANGS: Language[] = ['en', 'am', 'om']

type LanguageContextType = {
  lang: Language
  setLang: (l: Language) => void
  tr: (key: TranslationKey) => string
}

const LanguageContext = createContext<LanguageContextType>({
  lang: 'en',
  setLang: () => {},
  tr: (key) => translations.en[key] ?? key,
})

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>('en')

  useEffect(() => {
    SecureStore.getItemAsync(STORAGE_KEY).then(stored => {
      if (stored && VALID_LANGS.includes(stored as Language)) {
        setLangState(stored as Language)
      }
    }).catch(() => {})
  }, [])

  const setLang = (l: Language) => {
    setLangState(l)
    SecureStore.setItemAsync(STORAGE_KEY, l).catch(() => {})
  }

  const tr = useMemo(
    () => (key: TranslationKey): string =>
      translations[lang]?.[key] ?? translations.en[key] ?? key,
    [lang]
  )

  return (
    <LanguageContext.Provider value={{ lang, setLang, tr }}>
      {children}
    </LanguageContext.Provider>
  )
}

export const useLanguage = () => useContext(LanguageContext)
