import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  School,
  Lock,
  Sparkles,
  BookOpen,
  Calendar,
  Compass,
  Video,
  Search,
  MapPin,
  Sun,
  Moon,
  ArrowRight,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AppLanguage } from '../i18n/translations';
import { MOROCCO_REGIONS, MOROCCO_SCHOOLS } from '../data/moroccoSchools';
import { SkaiWordmarkAnimation } from './SkaiWordmarkAnimation';

export const LandingPage: React.FC = () => {
  const { t, language, setLanguage, isDark, toggleDark, signInWithGoogle } = useApp();
  const [selectedRegion, setSelectedRegion] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const filteredSchools = useMemo(() => {
    return MOROCCO_SCHOOLS.filter((sch) => {
      const regionOk = selectedRegion === 'ALL' || sch.region === selectedRegion;
      const q = searchQuery.trim().toLowerCase();
      const queryOk =
        !q ||
        sch.name.toLowerCase().includes(q) ||
        sch.city.toLowerCase().includes(q) ||
        sch.region.toLowerCase().includes(q);
      return regionOk && queryOk;
    }).slice(0, 6);
  }, [selectedRegion, searchQuery]);

  const handleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      setAuthError(err?.message || 'Unable to sign in right now.');
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F3] dark:bg-[#071224] text-[#0B192E] dark:text-slate-100 transition-colors">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-[#1E3354] bg-[#F8F7F3]/95 dark:bg-[#071224]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="#top"
            className="font-display text-2xl font-bold tracking-tight text-[#0B192E] dark:text-[#D4AF37] whitespace-nowrap shrink-0"
          >
            {t('brandName')}
          </a>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-700 dark:text-slate-300">
            <a
              href="#capabilities"
              className="hover:text-[#0B192E] dark:hover:text-[#D4AF37] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t('navFeatures')}
            </a>
            <a
              href="#verification"
              className="hover:text-[#0B192E] dark:hover:text-[#D4AF37] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t('navVerification')}
            </a>
            <a
              href="#schools"
              className="hover:text-[#0B192E] dark:hover:text-[#D4AF37] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t('navSchools')}
            </a>
            <a
              href="#portals"
              className="hover:text-[#0B192E] dark:hover:text-[#D4AF37] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t('navPortals')}
            </a>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn}
              className="px-5 py-2.5 rounded-lg text-xs font-semibold bg-[#0B192E] text-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#071224] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('navSignIn')}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="max-w-7xl mx-auto px-6">
        {/* Locale & Theme Toolbar below top bar */}
        <div className="pt-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 dark:border-[#1E3354]/70 pb-4">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {t('independentNotice')}
          </p>
          <div className="flex items-center gap-3">
            <div
              className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-[#0B192E] border border-slate-300/60 dark:border-[#1E3354]"
              role="group"
              aria-label={t('languageLabel')}
            >
              {(['en', 'fr', 'ar'] as AppLanguage[]).map((lng) => (
                <button
                  key={lng}
                  type="button"
                  onClick={() => setLanguage(lng)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    language === lng
                      ? 'bg-[#0B192E] text-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#071224]'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {lng === 'en' ? 'English' : lng === 'fr' ? 'Français' : 'العربية'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={toggleDark}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-300/70 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] text-xs font-medium hover:border-[#D4AF37] transition-colors whitespace-nowrap cursor-pointer"
              aria-label={t('themeLabel')}
            >
              {isDark ? <Sun className="w-3.5 h-3.5 text-[#D4AF37]" /> : <Moon className="w-3.5 h-3.5 text-[#0B192E]" />}
              <span>{isDark ? t('lightMode') : t('darkMode')}</span>
            </button>
          </div>
        </div>

        {/* Hero Section */}
        <section className="py-12 md:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-8">
            <div className="space-y-6">
              <div className="text-xs font-medium tracking-wide text-[#9A7B1C] dark:text-[#D4AF37]">
                {t('tagline')}
              </div>
              <h1
                className="font-display font-bold tracking-tight leading-[1.08] text-[#0B192E] dark:text-white"
                style={{ fontSize: 'clamp(2.35rem, 4.2vw, 3.85rem)', textWrap: 'balance' }}
              >
                {t('heroTitle')}
              </h1>
              <p className="text-base md:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                {t('heroSubtitle')}
              </p>

              {authError && (
                <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-500/10 text-xs text-rose-400">
                  {authError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={handleSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl text-sm font-semibold bg-[#0B192E] text-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#071224] hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer"
                >
                  <span>{t('heroCtaPrimary')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#schools"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl text-sm font-medium border border-slate-300 dark:border-[#1E3354] hover:border-[#D4AF37] transition-colors whitespace-nowrap"
                >
                  <span>{t('heroCtaSecondary')}</span>
                </a>
              </div>
            </div>

            <div className="pt-6 border-t border-slate-200 dark:border-[#1E3354]">
              <SkaiWordmarkAnimation subtitle={t('skaiFullName')} />
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {t('skaiTagline')}
              </p>
            </div>
          </div>

          {/* Architectural Gold & Navy Focal Visual */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-[#0B192E] text-white p-8 flex flex-col justify-between relative overflow-hidden">
            <svg
              viewBox="0 0 400 320"
              className="w-full h-56 md:h-64 opacity-95"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="goldGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#F5D77F" />
                  <stop offset="50%" stopColor="#D4AF37" />
                  <stop offset="100%" stopColor="#9A7B1C" />
                </linearGradient>
              </defs>
              <rect x="24" y="20" width="352" height="280" rx="18" fill="#071224" stroke="#1E3354" strokeWidth="1.5" />
              {/* Moroccan Geometric Star & Arch Crest */}
              <path
                d="M200 54 L224 106 L280 106 L236 142 L252 196 L200 164 L148 196 L164 142 L120 106 L176 106 Z"
                fill="none"
                stroke="url(#goldGrad)"
                strokeWidth="2"
              />
              <circle cx="200" cy="132" r="56" fill="none" stroke="url(#goldGrad)" strokeWidth="1" strokeDasharray="4 4" />
              <circle cx="200" cy="132" r="24" fill="#122442" stroke="url(#goldGrad)" strokeWidth="1.5" />
              <path d="M190 132 L197 139 L212 124" fill="none" stroke="#F5D77F" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              <line x1="64" y1="226" x2="336" y2="226" stroke="#1E3354" strokeWidth="1" />
              <text x="200" y="254" textAnchor="middle" fill="#D4AF37" fontSize="13" fontFamily="serif" fontWeight="700">
                ACADÉ.MA VERIFIED GATEWAY
              </text>
              <text x="200" y="276" textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="sans-serif">
                12 Moroccan Regions · AES-256 Massar Protection
              </text>
            </svg>

            <div className="space-y-3 pt-6 border-t border-[#1E3354]">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>{t('stepPersonal')}</span>
                <span className="font-mono-tabular text-[#D4AF37]">01</span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>{t('stepStudentSchool')}</span>
                <span className="font-mono-tabular text-[#D4AF37]">02</span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>{t('stepDocuments')}</span>
                <span className="font-mono-tabular text-[#D4AF37]">03</span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>{t('stepConsent')}</span>
                <span className="font-mono-tabular text-[#D4AF37]">04</span>
              </div>
            </div>
          </div>
        </section>

        {/* Core Trust & Architecture Strip */}
        <section id="verification" className="py-12 border-t border-slate-200 dark:border-[#1E3354] grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-3">
            <ShieldCheck className="w-6 h-6 text-[#D4AF37]" />
            <h2 className="text-lg font-semibold">{t('trustPillar1Title')}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('trustPillar1Desc')}
            </p>
          </div>
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-3">
            <Lock className="w-6 h-6 text-[#D4AF37]" />
            <h2 className="text-lg font-semibold">{t('trustPillar2Title')}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('trustPillar2Desc')}
            </p>
          </div>
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-3">
            <School className="w-6 h-6 text-[#D4AF37]" />
            <h2 className="text-lg font-semibold">{t('trustPillar3Title')}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('trustPillar3Desc')}
            </p>
          </div>
        </section>

        {/* Capabilities Bento */}
        <section id="capabilities" className="py-12 border-t border-slate-200 dark:border-[#1E3354] space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-3xl font-bold">{t('navFeatures')}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {t('lockedNotice')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: BookOpen, title: t('menuAcademics'), desc: 'Continuous assessments, regional/national tracks, semester averages, and attendance.' },
              { icon: Sparkles, title: t('menuSkai'), desc: 'WhatsApp-inspired multilingual tutor with private memory, PDF/image analysis, and real academic context.' },
              { icon: Calendar, title: t('menuExams'), desc: '7-day daily exam countdown reminders linked directly to focused SKAI study sessions.' },
              { icon: Compass, title: t('menuFutureMe'), desc: '100-question psychometric and academic orientation generating top 10 career pathways.' },
              { icon: Video, title: t('menuLive'), desc: 'School-authorized WebRTC virtual classrooms with digital whiteboard and attendance logging.' },
              { icon: ShieldCheck, title: t('menuDigitalId'), desc: 'Verifiable QR Digital Student Card with downloadable printable PDF after identity approval.' },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <Icon className="w-5 h-5 text-[#D4AF37]" />
                    <span className="font-mono-tabular text-xs text-slate-400">0{idx + 1}</span>
                  </div>
                  <h3 className="font-semibold text-base">{item.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Searchable 12-Region Moroccan School Directory */}
        <section id="schools" className="py-12 border-t border-slate-200 dark:border-[#1E3354] space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-3xl font-bold">{t('schoolsDirectoryTitle')}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                12 Moroccan Regions · Public, Private & Mission Institutions
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('searchSchoolPlaceholder')}
                  className="ps-9 pe-4 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] text-sm focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <select
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                aria-label={t('region')}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] text-sm focus:outline-none focus:border-[#D4AF37]"
              >
                <option value="ALL">All 12 Regions</option>
                {MOROCCO_REGIONS.map((r) => (
                  <option key={r.region} value={r.region}>
                    {r.region}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredSchools.map((sch) => (
              <div
                key={sch.id}
                className="p-5 rounded-xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-2"
              >
                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <span>{sch.schoolType}</span>
                  <span aria-hidden="true">·</span>
                  <span>{sch.city}</span>
                </div>
                <h3 className="font-semibold text-base">{sch.name}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                  <span>{sch.address}</span>
                </p>
                <div className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                  {sch.region} · {sch.levels.join(' / ')}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Portals Overview */}
        <section id="portals" className="py-12 border-t border-slate-200 dark:border-[#1E3354] grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { title: 'Parents', desc: 'Monitor verified children’s grades, attendance, timetables, exam schedules, and authorized transport.' },
            { title: 'Teachers', desc: 'Enter verified grades, record attendance, schedule virtual classrooms, assign homework, and generate quizzes.' },
            { title: 'School Administrators', desc: 'Review and approve student identity verification, manage institution classes, and publish announcements.' },
          ].map((portal) => (
            <div key={portal.title} className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-2">
              <h3 className="font-semibold text-lg text-[#0B192E] dark:text-[#D4AF37]">{portal.title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{portal.desc}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-[#1E3354] py-8 mt-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>ACADÉ.MA · {t('tagline')}</span>
          <span>{t('independentNotice')}</span>
        </div>
      </footer>
    </div>
  );
};
