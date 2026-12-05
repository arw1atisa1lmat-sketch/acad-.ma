import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarDays,
  Compass,
  CreditCard,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Timer,
  Users,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useApp } from '../contexts/AppContext';
import { AppLanguage } from '../i18n/translations';
import {
  AttendanceRecord,
  ExamRecord,
  GradeRecord,
  HomeworkItem,
  NotificationItem,
  TimetableEntry,
} from '../types/acade';
import { StudentDashboardOverview } from './StudentDashboardOverview';
import { AcademicsManager } from './AcademicsManager';
import { ExamGuardian } from './ExamGuardian';
import { SkaiAssistant } from './SkaiAssistant';
import { SkaiCreateStudio } from './SkaiCreateStudio';
import { FutureMeCareer } from './FutureMeCareer';
import { MyWeekPlanner } from './MyWeekPlanner';
import { FocusPomodoro } from './FocusPomodoro';
import { LiveClassroomView } from './LiveClassroomView';
import { DiscoveryAndTransport } from './DiscoveryAndTransport';
import { DigitalStudentId } from './DigitalStudentId';
import { RolePortals } from './RolePortals';
import { PrivacyAndThemeSettings } from './PrivacyAndThemeSettings';

export const StudentShell: React.FC<{
  initialTab?: string;
  onExitAdminShortcut?: () => void;
}> = ({ initialTab = 'dashboard', onExitAdminShortcut }) => {
  const {
    user,
    student,
    language,
    setLanguage,
    isDark,
    toggleDark,
    signOut,
    t,
    accentColor,
    isSuperAdminEmail,
  } = useApp();

  const [activeTab, setActiveTab] = useState(initialTab);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [grades, setGrades] = useState<GradeRecord[]>([]);
  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [homework, setHomework] = useState<HomeworkItem[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [skaiExamContext, setSkaiExamContext] = useState<ExamRecord | null>(null);
  const [skaiCreatePrompt, setSkaiCreatePrompt] = useState<string | undefined>(undefined);

  const isVerifiedStudent = student?.verification === 'VERIFIED';

  const loadAcademicWorkspace = useCallback(async () => {
    if (!user || !isVerifiedStudent) return;
    try {
      const [gSnap, eSnap, tSnap, hSnap, aSnap, nSnap] = await Promise.all([
        getDocs(query(collection(db, 'students', user.uid, 'grades'), limit(80))),
        getDocs(query(collection(db, 'students', user.uid, 'exams'), limit(60))),
        getDocs(query(collection(db, 'students', user.uid, 'timetables'), limit(80))),
        getDocs(query(collection(db, 'students', user.uid, 'homework'), limit(60))),
        getDocs(query(collection(db, 'students', user.uid, 'attendance'), limit(80))),
        getDocs(
          query(
            collection(db, 'students', user.uid, 'notifications'),
            orderBy('createdAt', 'desc'),
            limit(40)
          )
        ),
      ]);

      const loadedExams = eSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ExamRecord, 'id'>),
      }));
      const loadedNotifs = nSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<NotificationItem, 'id'>),
      }));

      setGrades(gSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GradeRecord, 'id'>) })));
      setExams(loadedExams);
      setTimetable(
        tSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TimetableEntry, 'id'>) }))
      );
      setHomework(
        hSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HomeworkItem, 'id'>) }))
      );
      setAttendance(
        aSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }))
      );
      setNotifications(loadedNotifs);

      // Sync 7-day Exam Guardian daily reminders cleanly without duplicate writes
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayKey = today.toISOString().slice(0, 10);
      const existingDedupeKeys = new Set(loadedNotifs.map((n) => n.dedupeKey).filter(Boolean));

      for (const ex of loadedExams) {
        const target = new Date(`${ex.examDate}T00:00:00`);
        const daysLeft = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (daysLeft >= 0 && daysLeft <= 7) {
          const dedupeKey = `${ex.id}_d${daysLeft}_${todayKey}`;
          if (!existingDedupeKeys.has(dedupeKey)) {
            const notifId = `notif_${ex.id}_d${daysLeft}_${todayKey.replace(/-/g, '')}`;
            const dayPhrase =
              daysLeft === 0
                ? 'is TODAY'
                : daysLeft === 1
                ? 'is TOMORROW'
                : `is in ${daysLeft} days`;
            await setDoc(doc(db, 'students', user.uid, 'notifications', notifId), {
              studentId: user.uid,
              title: `Exam Guardian: ${ex.subjectName}`,
              message: `Your exam "${ex.title}" ${dayPhrase} (${ex.examDate}). Open SKAI to review key concepts.`,
              notificationType: 'EXAM_REMINDER',
              relatedExamId: ex.id,
              daysBefore: daysLeft,
              dedupeKey,
              read: false,
              createdAt: serverTimestamp(),
            });
            existingDedupeKeys.add(dedupeKey);
          }
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `students/${user.uid}`);
    }
  }, [user, isVerifiedStudent]);

  useEffect(() => {
    void loadAcademicWorkspace();
  }, [loadAcademicWorkspace]);

  const handleMarkNotificationRead = async (notifId: string) => {
    if (!user) return;
    await updateDoc(doc(db, 'students', user.uid, 'notifications', notifId), { read: true });
    setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, read: true } : n)));
  };

  const handleOpenExamInSkai = (exam: ExamRecord) => {
    setSkaiExamContext(exam);
    setActiveTab('skai');
  };

  const navItems = isVerifiedStudent
    ? [
        { id: 'dashboard', label: t('menuDashboard'), icon: LayoutDashboard },
        { id: 'academics', label: t('menuAcademics'), icon: BookOpen },
        { id: 'exams', label: t('menuExams'), icon: Bell },
        { id: 'skai', label: t('menuSkai'), icon: Sparkles },
        { id: 'skai-create', label: t('menuSkaiCreate'), icon: Wand2 },
        { id: 'futureme', label: t('menuFutureMe'), icon: Compass },
        { id: 'my-week', label: t('menuMyWeek'), icon: CalendarDays },
        { id: 'focus', label: t('menuFocus'), icon: Timer },
        { id: 'live', label: t('menuLive'), icon: Video },
        { id: 'discovery', label: t('menuDiscovery'), icon: MapPin },
        { id: 'digital-id', label: t('menuDigitalId'), icon: CreditCard },
        { id: 'portals', label: t('menuPortals'), icon: Users },
        { id: 'settings', label: t('menuSecurity'), icon: Settings },
      ]
    : [
        { id: 'portals', label: t('menuPortals'), icon: Users },
        { id: 'settings', label: t('menuSecurity'), icon: Settings },
      ];

  return (
    <div className="min-h-screen bg-[#F8F7F3] dark:bg-[#071224] text-[#0B192E] dark:text-slate-100 flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 start-0 z-40 w-64 border-e border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] flex flex-col transition-transform lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full rtl:translate-x-full'
        }`}
      >
        <div className="p-5 border-b border-slate-200 dark:border-[#1E3354] flex items-center justify-between">
          <div>
            <div className="font-display text-2xl font-bold text-[#0B192E] dark:text-[#D4AF37]">
              {t('brandName')}
            </div>
            <div className="text-[11px] text-slate-500 truncate">{t('tagline')}</div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1 text-slate-400 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                style={active ? { backgroundColor: `${accentColor}22`, color: accentColor } : undefined}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-start cursor-pointer transition-colors ${
                  active
                    ? 'border border-[#D4AF37]/40'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#122442]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-[#1E3354] space-y-2">
          {onExitAdminShortcut && isSuperAdminEmail && !isVerifiedStudent && (
            <button
              type="button"
              onClick={onExitAdminShortcut}
              className="w-full py-2 rounded-lg border border-[#D4AF37]/50 text-[#D4AF37] text-xs font-semibold cursor-pointer"
            >
              Back to Verification Wizard
            </button>
          )}
          <button
            type="button"
            onClick={signOut}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E3354] text-xs font-medium hover:border-[#D4AF37] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t('signOut')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-6 border-b border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-[#1E3354] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {student?.schoolName || 'ACADÉ.MA Portal'}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#071224]">
              {(['en', 'fr', 'ar'] as AppLanguage[]).map((lng) => (
                <button
                  key={lng}
                  type="button"
                  onClick={() => setLanguage(lng)}
                  className={`px-2 py-1 rounded text-xs font-semibold cursor-pointer ${
                    language === lng
                      ? 'bg-[#0B192E] text-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#071224]'
                      : 'text-slate-500'
                  }`}
                >
                  {lng.toUpperCase()}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={toggleDark}
              className="p-2 rounded-lg border border-slate-200 dark:border-[#1E3354] cursor-pointer"
              aria-label={t('themeLabel')}
            >
              {isDark ? <Sun className="w-4 h-4 text-[#D4AF37]" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 md:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && isVerifiedStudent && (
            <StudentDashboardOverview
              grades={grades}
              exams={exams}
              timetable={timetable}
              homework={homework}
              attendance={attendance}
              notifications={notifications}
              onNavigate={setActiveTab}
              onOpenExamInSkai={handleOpenExamInSkai}
              onMarkNotificationRead={(id) => void handleMarkNotificationRead(id)}
            />
          )}
          {activeTab === 'academics' && isVerifiedStudent && (
            <AcademicsManager
              grades={grades}
              timetable={timetable}
              homework={homework}
              attendance={attendance}
              onRefresh={loadAcademicWorkspace}
            />
          )}
          {activeTab === 'exams' && isVerifiedStudent && (
            <ExamGuardian
              exams={exams}
              notifications={notifications}
              onRefresh={loadAcademicWorkspace}
              onPrepareWithSkai={handleOpenExamInSkai}
            />
          )}
          {activeTab === 'skai' && isVerifiedStudent && (
            <SkaiAssistant
              grades={grades}
              exams={exams}
              timetable={timetable}
              homework={homework}
              relatedExam={skaiExamContext}
              onClearRelatedExam={() => setSkaiExamContext(null)}
              onOpenCreate={(prompt) => {
                setSkaiCreatePrompt(prompt);
                setActiveTab('skai-create');
              }}
            />
          )}
          {activeTab === 'skai-create' && isVerifiedStudent && (
            <SkaiCreateStudio
              initialPrompt={skaiCreatePrompt}
              onClearInitialPrompt={() => setSkaiCreatePrompt(undefined)}
            />
          )}
          {activeTab === 'futureme' && isVerifiedStudent && <FutureMeCareer grades={grades} />}
          {activeTab === 'my-week' && isVerifiedStudent && (
            <MyWeekPlanner
              timetable={timetable}
              exams={exams}
              homework={homework}
              grades={grades}
            />
          )}
          {activeTab === 'focus' && isVerifiedStudent && <FocusPomodoro />}
          {activeTab === 'live' && isVerifiedStudent && <LiveClassroomView />}
          {activeTab === 'discovery' && isVerifiedStudent && <DiscoveryAndTransport />}
          {activeTab === 'digital-id' && isVerifiedStudent && <DigitalStudentId />}
          {activeTab === 'portals' && <RolePortals initialPortal={isSuperAdminEmail ? 'admin' : undefined} />}
          {activeTab === 'settings' && <PrivacyAndThemeSettings />}
        </main>
      </div>
    </div>
  );
};
