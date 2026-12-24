import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { CHOICE_KEY, readChoice, saveChoice } from '../lib/cookieChoice.js';

const CookieConsentContext = createContext(null);

export function CookieConsentProvider({ children }) {
  const [choice, setChoice] = useState(readChoice);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const openerRef = useRef(null);

  // Si cambia en otra pestaña, vale también en esta (key es null cuando se borra todo).
  useEffect(() => {
    const onStorage = ({ key }) => {
      if (key === CHOICE_KEY || key === null) setChoice(readChoice());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const value = {
    decided: choice !== null,
    external: choice?.external === true,
    save: (external) => {
      saveChoice(external);
      setChoice({ external });
      setPreferencesOpen(false);
    },
    preferencesOpen,
    openerRef,
    openPreferences: (e) => {
      openerRef.current = e.currentTarget;
      setPreferencesOpen(true);
    },
    closePreferences: () => setPreferencesOpen(false),
  };

  return <CookieConsentContext.Provider value={value}>{children}</CookieConsentContext.Provider>;
}

export function useCookieConsent() {
  const ctx = useContext(CookieConsentContext);
  if (!ctx) {
    throw new Error('useCookieConsent must be used within CookieConsentProvider');
  }
  return ctx;
}
