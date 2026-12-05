import React, { useMemo, useState } from 'react';
import { Bell, Calendar as CalendarIcon, CheckCircle2, List, Plus, Sparkles, Trash2 } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useApp } from '../contexts/AppContext';
import { ExamRecord, NotificationItem } from '../types/acade';

interface Props {
  exams: ExamRecord[];
  notifications: NotificationItem[];
  onRefresh: () => Promise<void>;
  onPrepareWithSkai: (exam: ExamRecord) => void;
}

export const ExamGuardian: React.FC<Props> = ({
  exams,
  notifications,
  onRefresh,
  onPrepareWithSkai,
}) => {
  const { user, t, accentColor } = useApp();
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');

  // Add exam form (Student Uploaded -> isVerified: false)
  const [subjectName, setSubjectName] = useState('');
  const [title, setTitle] = useState('');
  const [examDate, setExamDate] = useState('');
  const [startTime, setStartTime] = useState('08:30');
  const [classroom, setClassroom] = useState('');
  const [topics, setTopics] = useState('');
  const [saving, setSaving] = useState(false);

  const sortedExams = useMemo(() => {
    return [...exams].sort((a, b) => a.examDate.localeCompare(b.examDate));
  }, [exams]);

  const daysUntil = (dateStr: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(`${dateStr}T00:00:00`);
    return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  };

  const handleAddExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !subjectName.trim() || !title.trim() || !examDate) return;
    setSaving(true);
    try {
      const id = `exam_${Date.now()}`;
      await setDoc(doc(db, 'students', user.uid, 'exams', id), {
        studentId: user.uid,
        subjectName: subjectName.trim().slice(0, 115),
        title: title.trim().slice(0, 155),
        examDate,
        startTime,
        classroom: classroom.trim().slice(0, 75),
        topics: topics.trim().slice(0, 950),
        preparationStatus: 'NOT_STARTED',
        isVerified: false,
        createdAt: serverTimestamp(),
      });
      setSubjectName('');
      setTitle('');
      setExamDate('');
      setClassroom('');
      setTopics('');
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `students/${user.uid}/exams`);
    } finally {
      setSaving(false);
    }
  };

  const handlePrepChange = async (examId: string, status: ExamRecord['preparationStatus']) => {
    if (!user) return;
    await updateDoc(doc(db, 'students', user.uid, 'exams', examId), {
      preparationStatus: status,
    });
    await onRefresh();
  };

  const handleDeleteExam = async (examId: string) => {
    if (!user) return;
    await deleteDoc(doc(db, 'students', user.uid, 'exams', examId));
    await onRefresh();
  };

  const handleMarkRead = async (notifId: string) => {
    if (!user) return;
    await updateDoc(doc(db, 'students', user.uid, 'notifications', notifId), { read: true });
    await onRefresh();
  };

  return (
    <div className="space-y-8">
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold flex items-center gap-2.5">
            <Bell className="w-7 h-7 text-[#D4AF37]" />
            <span>{t('examGuardianTitle')}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Automatic 7-day countdown reminders linked directly to SKAI preparation sessions.
          </p>
        </div>

        <div className="flex items-center gap-2 p-1 rounded-xl bg-slate-100 dark:bg-[#071224]">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              viewMode === 'list'
                ? 'bg-[#0B192E] text-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#071224]'
                : 'text-slate-500'
            }`}
          >
            <List className="w-4 h-4" />
            <span>List</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              viewMode === 'calendar'
                ? 'bg-[#0B192E] text-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#071224]'
                : 'text-slate-500'
            }`}
          >
            <CalendarIcon className="w-4 h-4" />
            <span>Schedule Grid</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Exams List / Grid */}
        <div className="lg:col-span-8 space-y-6">
          {/* Add Exam Form */}
          <form
            onSubmit={handleAddExam}
            className="p-5 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-3"
          >
            <div className="text-xs font-semibold flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#D4AF37]" />
              <span>Add Exam Date ({t('studentUploadedBadge')})</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="Subject (e.g. Mathematics)"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
              />
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Exam Title (e.g. Devoir Surveillé 2)"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
              />
              <input
                type="date"
                required
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
              />
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
              />
              <input
                type="text"
                value={classroom}
                onChange={(e) => setClassroom(e.target.value)}
                placeholder="Room (Optional)"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
              />
              <input
                type="text"
                value={topics}
                onChange={(e) => setTopics(e.target.value)}
                placeholder="Lessons / Topics covered"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                style={{ backgroundColor: accentColor }}
                className="px-4 py-2 rounded-lg text-xs font-bold text-[#071224] cursor-pointer"
              >
                {saving ? 'Adding...' : 'Save Exam'}
              </button>
            </div>
          </form>

          {sortedExams.length === 0 ? (
            <div className="p-10 rounded-2xl border border-dashed border-slate-300 dark:border-[#1E3354] text-center text-xs text-slate-500">
              {t('noVerifiedExams')}
            </div>
          ) : (
            <div className={viewMode === 'calendar' ? 'grid grid-cols-1 md:grid-cols-2 gap-4' : 'space-y-3'}>
              {sortedExams.map((ex) => {
                const diff = daysUntil(ex.examDate);
                const countdownText =
                  diff === 0
                    ? 'Today'
                    : diff === 1
                    ? 'Tomorrow'
                    : diff > 1
                    ? `In ${diff} days`
                    : `${Math.abs(diff)}d ago`;
                return (
                  <div
                    key={ex.id}
                    className="p-5 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-semibold text-[#D4AF37]">
                          {ex.subjectName} · {ex.isVerified ? t('officialRecordBadge') : t('studentUploadedBadge')}
                        </div>
                        <h3 className="font-semibold text-base">{ex.title}</h3>
                        <div className="text-xs text-slate-500 font-mono-tabular">
                          {ex.examDate} {ex.startTime ? `· ${ex.startTime}` : ''} {ex.classroom ? `· ${ex.classroom}` : ''}
                        </div>
                      </div>
                      <span className="text-xs font-bold font-mono-tabular text-[#D4AF37]">
                        {countdownText}
                      </span>
                    </div>

                    {ex.topics && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">Topics: {ex.topics}</p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-[#1E3354]">
                      <select
                        value={ex.preparationStatus}
                        onChange={(e) =>
                          void handlePrepChange(ex.id, e.target.value as ExamRecord['preparationStatus'])
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-white dark:bg-[#071224] text-xs"
                      >
                        <option value="NOT_STARTED">Not Started</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="READY">Ready</option>
                      </select>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onPrepareWithSkai(ex)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37]/15 text-[#D4AF37] text-xs font-semibold hover:bg-[#D4AF37]/25 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>{t('examPrepareWithSkai')}</span>
                        </button>
                        {!ex.isVerified && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteExam(ex.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Daily 7-Day Exam Alerts */}
        <aside className="lg:col-span-4 p-5 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-4 h-fit">
          <h2 className="font-semibold text-sm flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#D4AF37]" />
            <span>7-Day Reminder Log ({notifications.length})</span>
          </h2>
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500">
              Reminders automatically appear daily starting 7 days before any scheduled exam.
            </p>
          ) : (
            <div className="space-y-3 max-h-[520px] overflow-y-auto">
              {notifications.map((n) => {
                const linked = exams.find((ex) => ex.id === n.relatedExamId);
                return (
                  <div
                    key={n.id}
                    className={`p-3.5 rounded-xl border space-y-2 ${
                      n.read
                        ? 'border-slate-200 dark:border-[#1E3354] opacity-75'
                        : 'border-[#D4AF37]/50 bg-[#D4AF37]/5'
                    }`}
                  >
                    <div className="text-xs font-semibold">{n.title}</div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      {linked && (
                        <button
                          type="button"
                          onClick={() => {
                            void handleMarkRead(n.id);
                            onPrepareWithSkai(linked);
                          }}
                          className="font-semibold text-[#D4AF37] hover:underline cursor-pointer"
                        >
                          {t('examPrepareWithSkai')}
                        </button>
                      )}
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => void handleMarkRead(n.id)}
                          className="inline-flex items-center gap-1 text-emerald-500 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Acknowledge</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
