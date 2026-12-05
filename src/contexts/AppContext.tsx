import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { AppLanguage, TRANSLATIONS } from '../i18n/translations';
import { StudentRecord, ThemePresetId, UserProfile } from '../types/acade';

export interface ThemePalette {
  id: ThemePresetId;
  label: string;
  accent: string;
  accentText: string;
}

export const THEME_PRESETS: ThemePalette[] = [
  { id: 'navy-gold', label: 'Navy & Gold', accent: '#D4AF37', accentText: '#071224' },
  { id: 'rose-gold', label: 'Rose Gold', accent: '#E0A99B', accentText: '#0F172A' },
  { id: 'soft-pink', label: 'Soft Pink', accent: '#F4A6C1', accentText: '#0F172A' },
  { id: 'burgundy', label: 'Burgundy', accent: '#881337', accentText: '#FFFFFF' },
  { id: 'lavender', label: 'Lavender', accent: '#A78BFA', accentText: '#0F172A' },
  { id: 'baby-blue', label: 'Baby Blue', accent: '#7DD3FC', accentText: '#071224' },
  { id: 'cream', label: 'Cream', accent: '#E7D8B9', accentText: '#0F172A' },
  { id: 'sage-green', label: 'Sage Green', accent: '#84A98C', accentText: '#071224' },
  { id: 'black', label: 'Obsidian Black', accent: '#1E293B', accentText: '#F8FAFC' },
  { id: 'white', label: 'Ivory White', accent: '#E2E8F0', accentText: '#0F172A' },
];

interface AppContextValue {
  user: User | null;
  authReady: boolean;
  profile: UserProfile | null;
  student: StudentRecord | null;
  loadingData: boolean;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: (key: string) => string;
  isDark: boolean;
  toggleDark: () => void;
  themePreset: ThemePresetId;
  customAccent: string;
  setThemePreset: (preset: ThemePresetId, customHex?: string) => void;
  accentColor: string;
  accentTextColor: string;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshUserData: () => Promise<void>;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
  isSuperAdminEmail: boolean;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  const [language, setLanguageState] = useState<AppLanguage>(() => {
    const saved = localStorage.getItem('acade_lang');
    return saved === 'fr' || saved === 'ar' || saved === 'en' ? saved : 'en';
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('acade_dark');
    return saved === null ? true : saved === 'true';
  });

  const [themePreset, setThemePresetState] = useState<ThemePresetId>(() => {
    const saved = localStorage.getItem('acade_theme_preset') as ThemePresetId | null;
    return saved || 'navy-gold';
  });

  const [customAccent, setCustomAccent] = useState<string>(() => {
    return localStorage.getItem('acade_custom_accent') || '#D4AF37';
  });

  // Sync HTML direction & language
  useEffect(() => {
    localStorage.setItem('acade_lang', language);
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  // Sync Tailwind dark class
  useEffect(() => {
    localStorage.setItem('acade_dark', String(isDark));
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  const activePresetObj = THEME_PRESETS.find((p) => p.id === themePreset) || THEME_PRESETS[0];
  const accentColor = themePreset === 'custom' ? customAccent : activePresetObj.accent;
  const accentTextColor = themePreset === 'custom' ? '#071224' : activePresetObj.accentText;

  useEffect(() => {
    document.documentElement.style.setProperty('--acade-accent', accentColor);
    document.documentElement.style.setProperty('--acade-accent-text', accentTextColor);
  }, [accentColor, accentTextColor]);

  const setLanguage = useCallback(
    (lang: AppLanguage) => {
      setLanguageState(lang);
      if (user && profile) {
        setDoc(
          doc(db, 'profiles', user.uid),
          {
            ...profile,
            preferredLanguage: lang,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch(() => {
          // Non-fatal preference sync
        });
      }
    },
    [user, profile]
  );

  const toggleDark = useCallback(() => {
    setIsDark((prev) => !prev);
  }, []);

  const setThemePreset = useCallback((preset: ThemePresetId, customHex?: string) => {
    setThemePresetState(preset);
    localStorage.setItem('acade_theme_preset', preset);
    if (customHex) {
      setCustomAccent(customHex);
      localStorage.setItem('acade_custom_accent', customHex);
    }
  }, []);

  const t = useCallback(
    (key: string): string => {
      return TRANSLATIONS[language][key] || TRANSLATIONS.en[key] || key;
    },
    [language]
  );

  const loadUserDocs = useCallback(async (firebaseUser: User) => {
    setLoadingData(true);
    try {
      const profileRef = doc(db, 'profiles', firebaseUser.uid);
      let profileSnap;
      try {
        profileSnap = await getDoc(profileRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `profiles/${firebaseUser.uid}`);
      }

      if (profileSnap && profileSnap.exists()) {
        const data = profileSnap.data() as UserProfile;
        setProfile(data);
        if (data.preferredLanguage === 'en' || data.preferredLanguage === 'fr' || data.preferredLanguage === 'ar') {
          setLanguageState(data.preferredLanguage);
        }
      } else {
        const parts = (firebaseUser.displayName || 'Student User').trim().split(/\s+/);
        const firstName = parts[0] || 'Student';
        const lastName = parts.slice(1).join(' ') || 'User';
        const isSuperAdmin = firebaseUser.email === 'arw1atisa1lmat@gmail.com';
        const initialProfile = {
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          firstName: firstName.slice(0, 80),
          lastName: lastName.slice(0, 80),
          preferredLanguage: language,
          role: isSuperAdmin ? 'SUPER_ADMIN' : 'STUDENT',
          consentLaw0908: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        try {
          await setDoc(profileRef, initialProfile);
          setProfile({
            ...initialProfile,
            role: isSuperAdmin ? 'SUPER_ADMIN' : 'STUDENT',
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `profiles/${firebaseUser.uid}`);
        }
      }

      const studentRef = doc(db, 'students', firebaseUser.uid);
      try {
        const studentSnap = await getDoc(studentRef);
        if (studentSnap.exists()) {
          setStudent(studentSnap.data() as StudentRecord);
        } else {
          setStudent(null);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `students/${firebaseUser.uid}`);
      }
    } finally {
      setLoadingData(false);
    }
  }, [language]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        await loadUserDocs(firebaseUser);
      } else {
        setProfile(null);
        setStudent(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadUserDocs]);

  const refreshUserData = useCallback(async () => {
    if (auth.currentUser) {
      await loadUserDocs(auth.currentUser);
    }
  }, [loadUserDocs]);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    setProfile(null);
    setStudent(null);
  }, []);

  const authFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('AUTHENTICATION_REQUIRED');
      }
      const token = await currentUser.getIdToken();
      const headers = new Headers(init.headers || {});
      headers.set('Authorization', `Bearer ${token}`);
      if (!headers.has('Content-Type') && !(init.body instanceof FormData)) {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(url, { ...init, headers });
    },
    []
  );

  const isSuperAdminEmail = user?.email === 'arw1atisa1lmat@gmail.com';

  return (
    <AppContext.Provider
      value={{
        user,
        authReady,
        profile,
        student,
        loadingData,
        language,
        setLanguage,
        t,
        isDark,
        toggleDark,
        themePreset,
        customAccent,
        setThemePreset,
        accentColor,
        accentTextColor,
        signInWithGoogle,
        signOut,
        refreshUserData,
        authFetch,
        isSuperAdminEmail,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
