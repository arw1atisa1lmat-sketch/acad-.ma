import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { Bell, BookOpen, Calendar, CheckSquare, ShieldCheck, Sparkles } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  AttendanceRecord,
  ExamRecord,
  GradeRecord,
  HomeworkItem,
  NotificationItem,
  TimetableEntry,
} from '../types/acade';

interface Props {
  grades: GradeRecord[];
  exams: ExamRecord[];
  timetable: TimetableEntry[];
  homework: HomeworkItem[];
  attendance: AttendanceRecord[];
  notifications: NotificationItem[];
  onNavigate: (tab: string) => void;
  onOpenExamInSkai: (exam: ExamRecord) => void;
  onMarkNotificationRead: (id: string) => void;
}

export const StudentDashboardOverview: React.FC<Props> = ({
  grades,
  exams,
  timetable,
  homework,
  attendance,
  notifications,
  onNavigate,
  onOpenExamInSkai,
  onMarkNotificationRead,
}) => {
  const { student, t, accentColor } = useApp();

  const subjectAverages = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    for (const g of grades) {
      if (g.maximumGrade <= 0) continue;
      const normalized20 = (g.grade / g.maximumGrade) * 20;
      const prev = map.get(g.subjectName) || { total: 0, count: 0 };
      map.set(g.subjectName, { total: prev.total + normalized20, count: prev.count + 1 });
    }
    return Array.from(map.entries()).map(([subject, val]) => ({
      subject,
      average: Math.round((val.total / val.count) * 100) / 100,
    }));
  }, [grades]);

  const overallAverage = useMemo(() => {
    if (subjectAverages.length === 0) return null;
    const sum = subjectAverages.reduce((acc, s) => acc + s.average, 0);
    return Math.round((sum / subjectAverages.length) * 100) / 100;
  }, [subjectAverages]);

  const upcomingExams = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return [...exams]
      .filter((e) => e.examDate >= today)
      .sort((a, b) => a.examDate.localeCompare(b.examDate));
  }, [exams]);

  const pendingHomeworkCount = homework.filter((h) => !h.completed).length;
  const absencesCount = attendance.filter((a) => a.status === 'ABSENT').length;

  return (
    <div className="space-y-8">
      {/* Header Summary */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-500">
            <ShieldCheck className="w-4 h-4" />
            <span>{t('statusVERIFIED')} · {student?.schoolName}</span>
          </div>
          <h1 className="font-display text-3xl font-bold">
            {student?.firstName} {student?.lastName}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {student?.educationalLevel} · {student?.className} · {student?.academicYear} · {student?.city}, {student?.region}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('skai')}
          style={{ backgroundColor: accentColor }}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-bold text-[#071224] hover:opacity-90 cursor-pointer shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          <span>{t('menuSkai')}</span>
        </button>
      </div>

      {/* KPI Grid (Tabular Numerals) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Overall Average</div>
          <div className="text-2xl font-bold font-mono-tabular">
            {overallAverage !== null ? `${overallAverage.toFixed(2)} / 20` : '—'}
          </div>
          <div className="text-[11px] text-slate-500">
            {grades.length > 0 ? `${grades.length} recorded assessments` : t('noAcademicRecords')}
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Next Exam</div>
          <div className="text-xl font-bold font-mono-tabular truncate">
            {upcomingExams[0] ? upcomingExams[0].subjectName : '—'}
          </div>
          <div className="text-[11px] text-slate-500">
            {upcomingExams[0] ? `${upcomingExams[0].examDate} · ${upcomingExams[0].title}` : t('noVerifiedExams')}
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Pending Homework</div>
          <div className="text-2xl font-bold font-mono-tabular">{pendingHomeworkCount}</div>
          <div className="text-[11px] text-slate-500">{timetable.length} timetable classes</div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Recorded Absences</div>
          <div className="text-2xl font-bold font-mono-tabular">{absencesCount}</div>
          <div className="text-[11px] text-slate-500">{attendance.length} attendance entries</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Subject Performance Chart */}
        <div className="lg:col-span-7 p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#D4AF37]" />
              <span>Subject Performance (/20)</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('academics')}
              className="text-xs font-semibold text-[#D4AF37] hover:underline cursor-pointer"
            >
              Manage Records
            </button>
          </div>

          {subjectAverages.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectAverages}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E3354" opacity={0.3} />
                  <XAxis dataKey="subject" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <YAxis domain={[0, 20]} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <Tooltip />
                  <Bar dataKey="average" fill={accentColor} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 flex flex-col items-center justify-center text-center p-6 border border-dashed border-slate-300 dark:border-[#1E3354] rounded-xl space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">{t('noAcademicRecords')}</p>
              <button
                type="button"
                onClick={() => onNavigate('academics')}
                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#D4AF37]/60 text-[#D4AF37] hover:bg-[#D4AF37]/10 cursor-pointer"
              >
                {t('addRecord')}
              </button>
            </div>
          )}
        </div>

        {/* Exam Guardian Notifications */}
        <div className="lg:col-span-5 p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#D4AF37]" />
              <span>Exam Guardian Alerts</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('exams')}
              className="text-xs font-semibold text-[#D4AF37] hover:underline cursor-pointer"
            >
              {t('menuExams')}
            </button>
          </div>

          {notifications.length > 0 ? (
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {notifications.slice(0, 6).map((n) => {
                const linkedExam = exams.find((e) => e.id === n.relatedExamId);
                return (
                  <div
                    key={n.id}
                    className={`p-3.5 rounded-xl border ${
                      n.read
                        ? 'border-slate-200 dark:border-[#1E3354] opacity-75'
                        : 'border-[#D4AF37]/50 bg-[#D4AF37]/5'
                    } space-y-2`}
                  >
                    <div className="text-xs font-semibold">{n.title}</div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                    <div className="flex items-center gap-3">
                      {linkedExam && (
                        <button
                          type="button"
                          onClick={() => {
                            onMarkNotificationRead(n.id);
                            onOpenExamInSkai(linkedExam);
                          }}
                          className="text-[11px] font-semibold text-[#D4AF37] hover:underline cursor-pointer"
                        >
                          {t('examPrepareWithSkai')}
                        </button>
                      )}
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => onMarkNotificationRead(n.id)}
                          className="text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="h-56 flex flex-col items-center justify-center text-center p-6 border border-dashed border-slate-300 dark:border-[#1E3354] rounded-xl space-y-2">
              <Calendar className="w-6 h-6 text-slate-400" />
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('noVerifiedExams')}</p>
            </div>
          )}
        </div>
      </div>

      {/* Homework Quick View */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-base flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-[#D4AF37]" />
            <span>Active Homework</span>
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('academics')}
            className="text-xs font-semibold text-[#D4AF37] hover:underline cursor-pointer"
          >
            View All
          </button>
        </div>
        {homework.length === 0 ? (
          <p className="text-xs text-slate-500">{t('noAcademicRecords')}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {homework.slice(0, 3).map((hw) => (
              <div key={hw.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-[#1E3354] space-y-1">
                <div className="text-[11px] text-[#D4AF37] font-semibold">{hw.subjectName}</div>
                <div className="text-sm font-medium">{hw.title}</div>
                <div className="text-[11px] text-slate-500">
                  {hw.dueDate || 'No due date'} · {hw.completed ? 'Completed' : 'Pending'}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
