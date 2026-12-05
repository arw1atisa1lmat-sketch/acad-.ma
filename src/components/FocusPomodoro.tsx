import React, { useEffect, useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { CheckCircle2, Flame, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useApp } from '../contexts/AppContext';
import { FocusSession } from '../types/acade';

export const FocusPomodoro: React.FC = () => {
  const { user, student, t, accentColor } = useApp();

  const [studyMins, setStudyMins] = useState(25);
  const [shortBreakMins, setShortBreakMins] = useState(5);
  const [longBreakMins, setLongBreakMins] = useState(20);
  const [sessionType, setSessionType] = useState<FocusSession['sessionType']>('STUDY');
  const [subjectName, setSubjectName] = useState('');

  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState<FocusSession[]>([]);

  const loadSessions = async () => {
    if (!user || student?.verification !== 'VERIFIED') return;
    try {
      const snap = await getDocs(
        query(collection(db, 'students', user.uid, 'focus_sessions'), orderBy('startedAt', 'desc'), limit(100))
      );
      setSessions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FocusSession, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `students/${user.uid}/focus_sessions`);
    }
  };

  useEffect(() => {
    void loadSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, student?.verification]);

  const targetDurationForMode = (mode: FocusSession['sessionType']) => {
    if (mode === 'SHORT_BREAK') return shortBreakMins;
    if (mode === 'LONG_BREAK') return longBreakMins;
    return studyMins;
  };

  const switchMode = (mode: FocusSession['sessionType']) => {
    setRunning(false);
    setSessionType(mode);
    setSecondsLeft(targetDurationForMode(mode) * 60);
  };

  const logSession = async (mins: number, type: FocusSession['sessionType']) => {
    if (!user || mins < 1) return;
    const id = `focus_${Date.now()}`;
    const docPayload: Record<string, unknown> = {
      studentId: user.uid,
      durationMinutes: Math.min(180, Math.max(1, Math.round(mins))),
      sessionType: type,
      completed: true,
      startedAt: serverTimestamp(),
    };
    if (subjectName.trim()) {
      docPayload.subjectName = subjectName.trim().slice(0, 115);
    }
    await setDoc(doc(db, 'students', user.uid, 'focus_sessions', id), docPayload);
    await loadSessions();
  };

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          void logSession(targetDurationForMode(sessionType), sessionType);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, sessionType, studyMins, shortBreakMins, longBreakMins]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const studySessions = sessions.filter((s) => s.sessionType === 'STUDY' && s.completed);
  const totalStudyMinutes = studySessions.reduce((acc, s) => acc + s.durationMinutes, 0);

  const chartData = useMemo(() => {
    const bySubject = new Map<string, number>();
    for (const s of studySessions) {
      const key = s.subjectName || 'General Study';
      bySubject.set(key, (bySubject.get(key) || 0) + s.durationMinutes);
    }
    return Array.from(bySubject.entries()).map(([subject, minutes]) => ({ subject, minutes }));
  }, [studySessions]);

  return (
    <div className="space-y-8">
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold flex items-center gap-2.5">
            <Timer className="w-7 h-7 text-[#D4AF37]" />
            <span>{t('focusTitle')}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Customizable Pomodoro intervals with live session tracking and subject statistics.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[#D4AF37]">
            <Flame className="w-4 h-4" />
            <span className="font-mono-tabular">{studySessions.length} sessions completed</span>
          </div>
          <div className="font-mono-tabular font-semibold">
            {(totalStudyMinutes / 60).toFixed(1)} total study hrs
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Timer Card */}
        <div className="lg:col-span-6 p-8 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] flex flex-col items-center space-y-6">
          <div className="flex items-center gap-2 p-1 rounded-xl bg-slate-100 dark:bg-[#071224]">
            {(
              [
                { id: 'STUDY' as const, label: 'Study' },
                { id: 'SHORT_BREAK' as const, label: 'Short Break' },
                { id: 'LONG_BREAK' as const, label: 'Long Break' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => switchMode(m.id)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  sessionType === m.id
                    ? 'bg-[#0B192E] text-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#071224]'
                    : 'text-slate-500'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="font-mono-tabular text-7xl font-bold tracking-tight">
            {mm}:{ss}
          </div>

          <input
            type="text"
            value={subjectName}
            onChange={(e) => setSubjectName(e.target.value)}
            placeholder="Current subject (e.g. Mathematics, Physics...)"
            className="w-full max-w-sm px-4 py-2.5 rounded-xl border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs text-center"
          />

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              style={{ backgroundColor: accentColor }}
              className="inline-flex items-center gap-2 px-7 py-3 rounded-xl text-xs font-bold text-[#071224] hover:opacity-90 cursor-pointer"
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{running ? t('pauseTimer') : t('startTimer')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(targetDurationForMode(sessionType) * 60);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-slate-300 dark:border-[#1E3354] text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t('resetTimer')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const elapsedMins = Math.max(
                  1,
                  Math.round((targetDurationForMode(sessionType) * 60 - secondsLeft) / 60) ||
                    targetDurationForMode(sessionType)
                );
                setRunning(false);
                void logSession(elapsedMins, sessionType);
                setSecondsLeft(targetDurationForMode(sessionType) * 60);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-emerald-500/40 text-emerald-500 text-xs font-semibold cursor-pointer"
              title="Complete and save session to log"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Log</span>
            </button>
          </div>

          {/* Custom Interval Config */}
          <div className="w-full pt-4 border-t border-slate-200 dark:border-[#1E3354] grid grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Study (min)</label>
              <input
                type="number"
                min={5}
                max={120}
                value={studyMins}
                onChange={(e) => {
                  const val = Math.max(5, Math.min(120, Number(e.target.value) || 25));
                  setStudyMins(val);
                  if (sessionType === 'STUDY' && !running) setSecondsLeft(val * 60);
                }}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Short Break</label>
              <input
                type="number"
                min={1}
                max={30}
                value={shortBreakMins}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(30, Number(e.target.value) || 5));
                  setShortBreakMins(val);
                  if (sessionType === 'SHORT_BREAK' && !running) setSecondsLeft(val * 60);
                }}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Long Break</label>
              <input
                type="number"
                min={5}
                max={60}
                value={longBreakMins}
                onChange={(e) => {
                  const val = Math.max(5, Math.min(60, Number(e.target.value) || 20));
                  setLongBreakMins(val);
                  if (sessionType === 'LONG_BREAK' && !running) setSecondsLeft(val * 60);
                }}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent font-mono-tabular"
              />
            </div>
          </div>
        </div>

        {/* Statistics Chart */}
        <div className="lg:col-span-6 p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-4">
          <h2 className="font-semibold text-base">Focus Minutes by Subject</h2>
          {chartData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E3354" opacity={0.3} />
                  <XAxis dataKey="subject" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <Tooltip />
                  <Bar dataKey="minutes" fill={accentColor} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center border border-dashed border-slate-300 dark:border-[#1E3354] rounded-xl text-xs text-slate-500">
              Complete or log a study interval to view focus analytics.
            </div>
          )}

          <div className="space-y-2 max-h-40 overflow-y-auto pt-2">
            {sessions.slice(0, 6).map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-[#1E3354]/60"
              >
                <span>{s.subjectName || s.sessionType}</span>
                <span className="font-mono-tabular text-[#D4AF37]">{s.durationMinutes} min</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
