import React, { useState } from 'react';
import { Moon, Palette, Shield, Sun, Trash2, Globe } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { THEME_PRESETS, useApp } from '../contexts/AppContext';
import { AppLanguage } from '../i18n/translations';

export const PrivacyAndThemeSettings: React.FC = () => {
  const {
    user,
    profile,
    language,
    setLanguage,
    isDark,
    toggleDark,
    themePreset,
    customAccent,
    setThemePreset,
    signOut,
    t,
  } = useApp();

  const [hexInput, setHexInput] = useState(customAccent);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDeleteAccount = async () => {
    if (!user) return;
    setDeleting(true);
    try {
      await setDoc(doc(db, 'audit_logs', `del_${Date.now()}`), {
        userId: user.uid,
        action: 'LAW_09_08_ACCOUNT_DELETION_REQUEST',
        resourceType: 'profiles',
        resourceId: user.uid,
        createdAt: serverTimestamp(),
      });
      await deleteDoc(doc(db, 'students', user.uid)).catch(() => undefined);
      await deleteDoc(doc(db, 'profiles', user.uid)).catch(() => undefined);
      await signOut();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E]">
        <h1 className="font-display text-3xl font-bold flex items-center gap-2.5">
          <Palette className="w-7 h-7 text-[#D4AF37]" />
          <span>{t('menuSecurity')}</span>
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Personalize workspace theme colors, light/dark mode, language, and Law 09-08 data rights.
        </p>
      </div>

      {/* Appearance & Theme Palette */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-base">{t('themeLabel')}</h2>
            <p className="text-xs text-slate-500">Default: Gold & Dark Navy Blue</p>
          </div>
          <button
            type="button"
            onClick={toggleDark}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-[#1E3354] text-xs font-semibold cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4 text-[#D4AF37]" /> : <Moon className="w-4 h-4" />}
            <span>{isDark ? t('lightMode') : t('darkMode')}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {THEME_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setThemePreset(preset.id)}
              className={`p-3 rounded-xl border text-start cursor-pointer transition-colors ${
                themePreset === preset.id
                  ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]'
                  : 'border-slate-200 dark:border-[#1E3354]'
              }`}
            >
              <span
                className="block w-full h-5 rounded-md mb-2"
                style={{ backgroundColor: preset.accent }}
              />
              <span className="text-xs font-medium block truncate">{preset.label}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200 dark:border-[#1E3354]">
          <span className="text-xs font-medium">Custom Accent Color:</span>
          <input
            type="color"
            value={hexInput}
            onChange={(e) => {
              setHexInput(e.target.value);
              setThemePreset('custom', e.target.value);
            }}
            className="w-9 h-9 rounded cursor-pointer bg-transparent"
          />
          <span className="text-xs font-mono-tabular text-slate-500">{hexInput}</span>
        </div>
      </div>

      {/* Language Selector */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Globe className="w-5 h-5 text-[#D4AF37]" />
          <div>
            <div className="font-semibold text-sm">{t('languageLabel')}</div>
            <div className="text-xs text-slate-500">English, Français, العربية (RTL)</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {(
            [
              { code: 'en', label: 'English' },
              { code: 'fr', label: 'Français' },
              { code: 'ar', label: 'العربية' },
            ] as { code: AppLanguage; label: string }[]
          ).map((lng) => (
            <button
              key={lng.code}
              type="button"
              onClick={() => setLanguage(lng.code)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                language === lng.code
                  ? 'bg-[#D4AF37] text-[#071224]'
                  : 'border border-slate-300 dark:border-[#1E3354]'
              }`}
            >
              {lng.label}
            </button>
          ))}
        </div>
      </div>

      {/* Law 09-08 & CNDP Privacy Controls */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-4">
        <h2 className="font-semibold text-base flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#D4AF37]" />
          <span>Law 09-08 & CNDP Data Governance</span>
        </h2>
        <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
          <div>
            <strong>Consent Recorded:</strong> {profile?.consentLaw0908 ? 'Yes (Verified Consent)' : 'Pending'}
          </div>
          <div>
            <strong>Massar Code Security:</strong> AES-256-GCM server-side encryption & masked UI display
          </div>
          <div>
            <strong>Data Ownership:</strong> Isolated per student account; never sold or shared with advertisers.
          </div>
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-[#1E3354]">
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-500/50 text-rose-400 text-xs font-semibold hover:bg-rose-500/10 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>{t('deleteAccountLabel')}</span>
          </button>
        </div>
      </div>

      {confirmDeleteOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full p-6 rounded-2xl border border-rose-500/40 bg-[#0B192E] text-white space-y-4">
            <h3 className="font-display text-2xl font-bold text-rose-400">Confirm Account Deletion</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Under Moroccan Law 09-08, this will remove your ACADÉ.MA profile and student verification record and sign you out immediately.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#1E3354] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDeleteAccount()}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Confirm Deletion'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
