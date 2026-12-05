import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Circle, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  collection,
  deleteDoc,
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
import { ExamRecord, GradeRecord, HomeworkItem, StudyTask, TimetableEntry } from '../types/acade';

const DAYS = [
  { id: 1, label: 'Monday' },
  { id: 2, label: 'Tuesday' },
  { id: 3, label: 'Wednesday' },
  { id: 4, label: 'Thursday' },
  { id: 5, label: 'Friday' },
  { id: 6, label: 'Saturday' },
  { id: 7, label: 'Sunday' },
];

interface Props {
  timetable: TimetableEntry[];
  exams: ExamRecord[];
  homework: HomeworkItem[];
  grades: GradeRecord[];
}

export const MyWeekPlanner: React.FC<Props> = ({ timetable, exams, homework, grades }) => {
  const { user, student, language, t, authFetch, accentColor } = useApp();
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [selectedDay, setSelectedDay] = useState<number | 'ALL'>('ALL');
  const [generating, setGenerating] = useState(false);
  const [rationale, setRationale] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Custom task form
  const [title, setTitle] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [category, setCategory] = useState<StudyTask['category']>('STUDY');
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState('18:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [peakPreference, setPeakPreference] = useState('Evening study 18:00-21:00, sport on Wednesday & Saturday');

  const loadTasks = async () => {
    if (!user || student?.verification !== 'VERIFIED') return;
    try {
      const snap = await getDocs(
        query(collection(db, 'students', user.uid, 'study_tasks'), orderBy('startTime', 'asc'), limit(120))
      );
      setTasks(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudyTask, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `students/${user.uid}/study_tasks`);
    }
  };

  useEffect(() => {
    void loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, student?.verification]);

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim()) return;
    const id = `task_${Date.now()}`;
    const payload: Record<string, unknown> = {
      studentId: user.uid,
      title: title.trim().slice(0, 175),
      category,
      dayOfWeek: Number(dayOfWeek),
      startTime,
      durationMinutes: Math.max(5, Math.min(600, Number(durationMinutes) || 45)),
      completed: false,
      createdAt: serverTimestamp(),
    };
    if (subjectName.trim()) payload.subjectName = subjectName.trim().slice(0, 115);

    await setDoc(doc(db, 'students', user.uid, 'study_tasks', id), payload);
    setTitle('');
    setSubjectName('');
    await loadTasks();
  };

  const toggleCompleted = async (task: StudyTask) => {
    if (!user) return;
    await updateDoc(doc(db, 'students', user.uid, 'study_tasks', task.id), {
      completed: !task.completed,
    });
    setTasks((prev) =>
      prev.map((tk) => (tk.id === task.id ? { ...tk, completed: !tk.completed } : tk))
    );
  };

  const deleteTask = async (id: string) => {
    if (!user) return;
    await deleteDoc(doc(db, 'students', user.uid, 'study_tasks', id));
    setTasks((prev) => prev.filter((tk) => tk.id !== id));
  };

  const handleGeneratePlan = async () => {
    if (!user || generating) return;
    setGenerating(true);
    setErrorMsg(null);
    try {
      const res = await authFetch('/api/my-week/generate', {
        method: 'POST',
        body: JSON.stringify({
          timetable,
          exams,
          homework: homework.filter((h) => !h.completed),
          grades,
          preferences: { note: peakPreference },
          language,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Could not generate weekly plan.');

      setRationale(payload.rationale || null);
      const validCategories = new Set(['STUDY', 'HOMEWORK', 'SPORT', 'PERSONAL', 'REST']);
      const generatedTasks = Array.isArray(payload.tasks) ? payload.tasks : [];
      for (let i = 0; i < generatedTasks.length; i++) {
        const gt = generatedTasks[i];
        const taskId = `task_ai_${Date.now()}_${i}`;
        const cat = validCategories.has(gt.category) ? gt.category : 'STUDY';
        const day = Math.min(7, Math.max(1, Math.round(Number(gt.dayOfWeek) || 1)));
        const dur = Math.min(600, Math.max(5, Math.round(Number(gt.durationMinutes) || 45)));
        const start = typeof gt.startTime === 'string' && gt.startTime.length >= 4 ? gt.startTime.slice(0, 10) : '18:00';
        const taskDoc: Record<string, unknown> = {
          studentId: user.uid,
          title: String(gt.title || 'Study Block').slice(0, 175),
          category: cat,
          dayOfWeek: day,
          startTime: start,
          durationMinutes: dur,
          completed: false,
          createdAt: serverTimestamp(),
        };
        if (gt.subjectName) taskDoc.subjectName = String(gt.subjectName).slice(0, 115);
        await setDoc(doc(db, 'students', user.uid, 'study_tasks', taskId), taskDoc);
      }
      await loadTasks();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to generate plan.');
    } finally {
      setGenerating(false);
    }
  };

  const completedCount = tasks.filter((tk) => tk.completed).length;
  const totalMinutes = tasks.reduce((acc, tk) => acc + tk.durationMinutes, 0);
  const visibleDays = useMemo(
    () => (selectedDay === 'ALL' ? DAYS : DAYS.filter((d) => d.id === selectedDay)),
    [selectedDay]
  );

  return (
    <div className="space-y-8">
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold flex items-center gap-2.5">
            <CalendarDays className="w-7 h-7 text-[#D4AF37]" />
            <span>{t('myWeekTitle')}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {completedCount}/{tasks.length} blocks completed · {(totalMinutes / 60).toFixed(1)} hrs scheduled
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <input
            type="text"
            value={peakPreference}
            onChange={(e) => setPeakPreference(e.target.value)}
            placeholder="Your study / sport preferences..."
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs min-w-[240px]"
          />
          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGeneratePlan()}
            style={{ backgroundColor: accentColor }}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-[#071224] hover:opacity-90 cursor-pointer shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>{generating ? 'Planning...' : t('generateWeeklyPlan')}</span>
          </button>
        </div>
      </div>

      {rationale && (
        <div className="p-4 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/5 text-xs">
          <strong>SKAI Plan Rationale:</strong> {rationale}
        </div>
      )}
      {errorMsg && (
        <div className="p-4 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-400">
          {errorMsg}
        </div>
      )}

      {/* Add Custom Task */}
      <form
        onSubmit={handleAddTask}
        className="p-5 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] grid grid-cols-1 md:grid-cols-6 gap-3 items-end"
      >
        <div className="md:col-span-2">
          <label className="block text-[11px] font-medium mb-1">Activity Title</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Solve Physics Exercises"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium mb-1">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as StudyTask['category'])}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-white dark:bg-[#071224] text-xs"
          >
            <option value="STUDY">Study</option>
            <option value="HOMEWORK">Homework</option>
            <option value="SPORT">Sport</option>
            <option value="PERSONAL">Personal</option>
            <option value="REST">Rest</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium mb-1">Day</label>
          <select
            value={dayOfWeek}
            onChange={(e) => setDayOfWeek(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-white dark:bg-[#071224] text-xs"
          >
            {DAYS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-medium mb-1">Time</label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium mb-1">Mins</label>
            <input
              type="number"
              min={10}
              max={300}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
            />
          </div>
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg border border-[#D4AF37] text-[#D4AF37] text-xs font-bold hover:bg-[#D4AF37]/10 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add</span>
        </button>
      </form>

      {/* Day Filter */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedDay('ALL')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            selectedDay === 'ALL'
              ? 'bg-[#D4AF37] text-[#071224]'
              : 'border border-slate-300 dark:border-[#1E3354]'
          }`}
        >
          Full Week
        </button>
        {DAYS.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => setSelectedDay(d.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              selectedDay === d.id
                ? 'bg-[#D4AF37] text-[#071224]'
                : 'border border-slate-300 dark:border-[#1E3354]'
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>

      {/* Weekly Columns */}
      <div className={`grid grid-cols-1 ${selectedDay === 'ALL' ? 'md:grid-cols-2 lg:grid-cols-4' : ''} gap-4`}>
        {visibleDays.map((day) => {
          const dayTasks = tasks.filter((tk) => tk.dayOfWeek === day.id);
          const dayClasses = timetable.filter((tt) => tt.dayOfWeek === day.id);
          return (
            <div
              key={day.id}
              className="p-4 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-3"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#1E3354] pb-2">
                <span className="font-semibold text-sm">{day.label}</span>
                <span className="text-[11px] text-slate-500 font-mono-tabular">
                  {dayClasses.length} class · {dayTasks.length} plan
                </span>
              </div>

              {dayClasses.map((cl) => (
                <div
                  key={cl.id}
                  className="p-2.5 rounded-lg bg-slate-100 dark:bg-[#071224] text-[11px] text-slate-500"
                >
                  <div className="font-semibold text-slate-700 dark:text-slate-300">{cl.subjectName}</div>
                  <div>{cl.startTime} - {cl.endTime} (School Timetable)</div>
                </div>
              ))}

              {dayTasks.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">No study tasks planned.</p>
              ) : (
                <div className="space-y-2">
                  {dayTasks.map((tk) => (
                    <div
                      key={tk.id}
                      className={`p-3 rounded-xl border flex items-start justify-between gap-2 ${
                        tk.completed
                          ? 'border-emerald-500/30 bg-emerald-500/5 opacity-75'
                          : 'border-slate-200 dark:border-[#1E3354]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void toggleCompleted(tk)}
                        className="flex items-start gap-2 text-start cursor-pointer min-w-0"
                      >
                        {tk.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className={`text-xs font-semibold ${tk.completed ? 'line-through' : ''}`}>
                            {tk.title}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono-tabular">
                            {tk.startTime} · {tk.durationMinutes}m · {tk.category}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteTask(tk.id)}
                        className="text-slate-400 hover:text-rose-400 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
