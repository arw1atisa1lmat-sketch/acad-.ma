import React, { useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { BookOpen, Calendar, CheckSquare, Clock, Plus, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useApp } from '../contexts/AppContext';
import {
  AttendanceRecord,
  GradeRecord,
  HomeworkItem,
  TimetableEntry,
} from '../types/acade';

interface Props {
  grades: GradeRecord[];
  timetable: TimetableEntry[];
  homework: HomeworkItem[];
  attendance: AttendanceRecord[];
  onRefresh: () => Promise<void>;
}

const DAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const AcademicsManager: React.FC<Props> = ({
  grades,
  timetable,
  homework,
  attendance,
  onRefresh,
}) => {
  const { user, student, t } = useApp();
  const [subTab, setSubTab] = useState<'grades' | 'timetable' | 'homework' | 'attendance'>('grades');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Add Student-Uploaded Grade form
  const [subjectName, setSubjectName] = useState('');
  const [semester, setSemester] = useState<'S1' | 'S2' | 'REGIONAL' | 'NATIONAL'>('S1');
  const [assessmentName, setAssessmentName] = useState('');
  const [gradeVal, setGradeVal] = useState('');
  const [maxGradeVal, setMaxGradeVal] = useState('20');

  // Add Timetable form
  const [ttSubject, setTtSubject] = useState('');
  const [ttDay, setTtDay] = useState(1);
  const [ttStart, setTtStart] = useState('08:30');
  const [ttEnd, setTtEnd] = useState('10:30');
  const [ttRoom, setTtRoom] = useState('');

  // Add Homework form
  const [hwSubject, setHwSubject] = useState('');
  const [hwTitle, setHwTitle] = useState('');
  const [hwDue, setHwDue] = useState('');

  const handleAddGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !student) return;
    setErrorMsg(null);
    const numGrade = Number(gradeVal);
    const numMax = Number(maxGradeVal);
    if (!subjectName.trim() || !assessmentName.trim() || Number.isNaN(numGrade) || numMax <= 0) {
      setErrorMsg('Please enter valid subject, assessment name, and numeric grade.');
      return;
    }

    const gradeId = `g_${Date.now()}`;
    try {
      await setDoc(doc(db, 'students', user.uid, 'grades', gradeId), {
        studentId: user.uid,
        schoolId: student.schoolId,
        subjectName: subjectName.trim().slice(0, 120),
        academicYear: student.academicYear,
        semester,
        assessmentName: assessmentName.trim().slice(0, 120),
        grade: numGrade,
        maximumGrade: numMax,
        sourceType: 'STUDENT_UPLOADED',
        isVerified: false,
        createdAt: serverTimestamp(),
      });
      setSubjectName('');
      setAssessmentName('');
      setGradeVal('');
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `students/${user.uid}/grades/${gradeId}`);
    }
  };

  const handleDeleteUnverifiedGrade = async (gradeId: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'students', user.uid, 'grades', gradeId));
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `students/${user.uid}/grades/${gradeId}`);
    }
  };

  const handleAddTimetable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !student || !ttSubject.trim()) return;
    const entryId = `tt_${Date.now()}`;
    try {
      await setDoc(doc(db, 'students', user.uid, 'timetables', entryId), {
        studentId: user.uid,
        subjectName: ttSubject.trim().slice(0, 120),
        dayOfWeek: ttDay,
        startTime: ttStart,
        endTime: ttEnd,
        classroom: ttRoom.trim().slice(0, 80),
        academicYear: student.academicYear,
        sourceType: 'STUDENT_UPLOADED',
        isVerified: false,
        createdAt: serverTimestamp(),
      });
      setTtSubject('');
      setTtRoom('');
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `students/${user.uid}/timetables/${entryId}`);
    }
  };

  const handleAddHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !hwSubject.trim() || !hwTitle.trim()) return;
    const hwId = `hw_${Date.now()}`;
    try {
      await setDoc(doc(db, 'students', user.uid, 'homework', hwId), {
        studentId: user.uid,
        subjectName: hwSubject.trim().slice(0, 120),
        title: hwTitle.trim().slice(0, 160),
        dueDate: hwDue,
        completed: false,
        sourceType: 'STUDENT_ADDED',
        createdAt: serverTimestamp(),
      });
      setHwSubject('');
      setHwTitle('');
      setHwDue('');
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `students/${user.uid}/homework/${hwId}`);
    }
  };

  const handleToggleHomework = async (hw: HomeworkItem) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'students', user.uid, 'homework', hw.id), {
        completed: !hw.completed,
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `students/${user.uid}/homework/${hw.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-bold">{t('menuAcademics')}</h1>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#0B192E] border border-slate-300/60 dark:border-[#1E3354]">
          {(
            [
              { id: 'grades' as const, label: 'Grades', icon: BookOpen },
              { id: 'timetable' as const, label: 'Timetable', icon: Clock },
              { id: 'homework' as const, label: 'Homework', icon: CheckSquare },
              { id: 'attendance' as const, label: 'Attendance', icon: Calendar },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  subTab === tab.id
                    ? 'bg-[#0B192E] text-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#071224]'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-500/10 text-xs text-rose-400">
          {errorMsg}
        </div>
      )}

      {subTab === 'grades' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-4">
            <h2 className="font-semibold text-base">Academic Transcript & Continuous Assessments</h2>
            {grades.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">{t('noAcademicRecords')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-[#1E3354] text-xs text-slate-500 text-start">
                      <th className="py-2.5 text-start">Subject</th>
                      <th className="py-2.5 text-start">Assessment</th>
                      <th className="py-2.5 text-start">Track</th>
                      <th className="py-2.5 text-end">Score</th>
                      <th className="py-2.5 text-start ps-4">Verification</th>
                      <th className="py-2.5 text-end">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {grades.map((g) => (
                      <tr key={g.id} className="border-b border-slate-100 dark:border-[#1E3354]/50">
                        <td className="py-3 font-medium">{g.subjectName}</td>
                        <td className="py-3 text-slate-600 dark:text-slate-300">{g.assessmentName}</td>
                        <td className="py-3 text-xs text-slate-500">{g.semester}</td>
                        <td className="py-3 text-end font-mono-tabular font-semibold">
                          {g.grade.toFixed(2)} / {g.maximumGrade}
                        </td>
                        <td className="py-3 ps-4 text-xs">
                          {g.isVerified ? (
                            <span className="inline-flex items-center gap-1 text-emerald-500 font-medium">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              {t('officialRecordBadge')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-500 font-medium">
                              <Upload className="w-3.5 h-3.5" />
                              {t('studentUploadedBadge')}
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-end">
                          {!g.isVerified && (
                            <button
                              type="button"
                              onClick={() => handleDeleteUnverifiedGrade(g.id)}
                              className="text-slate-400 hover:text-rose-400 cursor-pointer"
                              aria-label="Delete unverified grade"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <form
            onSubmit={handleAddGrade}
            className="lg:col-span-4 p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-4 h-fit"
          >
            <h2 className="font-semibold text-base">Upload Personal Grade Record</h2>
            <p className="text-xs text-slate-500">
              Marked clearly as Student Uploaded. Official grades can only be entered by authorized teachers.
            </p>
            <input
              type="text"
              required
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="Subject (e.g. Mathematics)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm"
            />
            <input
              type="text"
              required
              value={assessmentName}
              onChange={(e) => setAssessmentName(e.target.value)}
              placeholder="Assessment (e.g. Devoir Surveillé 1)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm"
            />
            <select
              value={semester}
              onChange={(e) => setSemester(e.target.value as any)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-white dark:bg-[#071224] text-sm"
            >
              <option value="S1">Semester 1</option>
              <option value="S2">Semester 2</option>
              <option value="REGIONAL">Regional Exam</option>
              <option value="NATIONAL">National Exam</option>
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                step="0.01"
                required
                value={gradeVal}
                onChange={(e) => setGradeVal(e.target.value)}
                placeholder="Score"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm font-mono-tabular"
              />
              <input
                type="number"
                step="0.01"
                required
                value={maxGradeVal}
                onChange={(e) => setMaxGradeVal(e.target.value)}
                placeholder="Max (20)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm font-mono-tabular"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#D4AF37] text-[#071224] text-xs font-bold hover:opacity-90 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{t('addRecord')}</span>
            </button>
          </form>
        </div>
      )}

      {subTab === 'timetable' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-4">
            <h2 className="font-semibold text-base">Weekly School Timetable</h2>
            {timetable.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">{t('noAcademicRecords')}</p>
            ) : (
              <div className="space-y-3">
                {[1, 2, 3, 4, 5, 6].map((day) => {
                  const slots = timetable
                    .filter((tItem) => tItem.dayOfWeek === day)
                    .sort((a, b) => a.startTime.localeCompare(b.startTime));
                  if (slots.length === 0) return null;
                  return (
                    <div key={day} className="p-4 rounded-xl border border-slate-200 dark:border-[#1E3354] space-y-2">
                      <div className="text-xs font-bold text-[#D4AF37]">{DAYS[day]}</div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {slots.map((slot) => (
                          <div key={slot.id} className="p-3 rounded-lg bg-slate-50 dark:bg-[#071224] flex items-center justify-between text-xs">
                            <div>
                              <div className="font-semibold">{slot.subjectName}</div>
                              <div className="text-slate-500">
                                {slot.classroom || 'Room TBD'} · {slot.isVerified ? t('officialRecordBadge') : t('studentUploadedBadge')}
                              </div>
                            </div>
                            <span className="font-mono-tabular text-[#D4AF37]">
                              {slot.startTime}–{slot.endTime}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <form
            onSubmit={handleAddTimetable}
            className="lg:col-span-4 p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-4 h-fit"
          >
            <h2 className="font-semibold text-base">Add Timetable Slot</h2>
            <input
              type="text"
              required
              value={ttSubject}
              onChange={(e) => setTtSubject(e.target.value)}
              placeholder="Subject"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm"
            />
            <select
              value={ttDay}
              onChange={(e) => setTtDay(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-white dark:bg-[#071224] text-sm"
            >
              {[1, 2, 3, 4, 5, 6].map((d) => (
                <option key={d} value={d}>{DAYS[d]}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="time"
                value={ttStart}
                onChange={(e) => setTtStart(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm"
              />
              <input
                type="time"
                value={ttEnd}
                onChange={(e) => setTtEnd(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm"
              />
            </div>
            <input
              type="text"
              value={ttRoom}
              onChange={(e) => setTtRoom(e.target.value)}
              placeholder="Classroom (e.g. S12)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#D4AF37] text-[#071224] text-xs font-bold cursor-pointer"
            >
              {t('addRecord')}
            </button>
          </form>
        </div>
      )}

      {subTab === 'homework' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-3">
            <h2 className="font-semibold text-base">Homework Tracker</h2>
            {homework.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">{t('noAcademicRecords')}</p>
            ) : (
              homework.map((hw) => (
                <label
                  key={hw.id}
                  className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-[#1E3354] cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={hw.completed}
                      onChange={() => handleToggleHomework(hw)}
                      className="accent-[#D4AF37]"
                    />
                    <div>
                      <div className={`text-sm font-medium ${hw.completed ? 'line-through text-slate-400' : ''}`}>
                        {hw.title}
                      </div>
                      <div className="text-xs text-slate-500">
                        {hw.subjectName} · {hw.dueDate || 'No due date'}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {hw.sourceType === 'OFFICIAL_TEACHER' ? t('officialRecordBadge') : t('studentUploadedBadge')}
                  </span>
                </label>
              ))
            )}
          </div>
          <form
            onSubmit={handleAddHomework}
            className="lg:col-span-4 p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-4 h-fit"
          >
            <h2 className="font-semibold text-base">Add Homework</h2>
            <input
              type="text"
              required
              value={hwSubject}
              onChange={(e) => setHwSubject(e.target.value)}
              placeholder="Subject"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm"
            />
            <input
              type="text"
              required
              value={hwTitle}
              onChange={(e) => setHwTitle(e.target.value)}
              placeholder="Assignment title"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm"
            />
            <input
              type="date"
              value={hwDue}
              onChange={(e) => setHwDue(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#D4AF37] text-[#071224] text-xs font-bold cursor-pointer"
            >
              {t('addRecord')}
            </button>
          </form>
        </div>
      )}

      {subTab === 'attendance' && (
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-4">
          <h2 className="font-semibold text-base">Official Attendance & Absences</h2>
          {attendance.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">{t('noAcademicRecords')}</p>
          ) : (
            <div className="space-y-2">
              {attendance.map((att) => (
                <div key={att.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-[#1E3354] flex items-center justify-between text-sm">
                  <div>
                    <span className="font-mono-tabular font-medium">{att.attendanceDate}</span>
                    {att.subjectName && <span className="text-slate-500"> · {att.subjectName}</span>}
                  </div>
                  <span className="text-xs font-semibold text-[#D4AF37]">
                    {att.status} · {att.sourceType}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
