import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  GraduationCap,
  Megaphone,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useApp } from '../contexts/AppContext';
import { MOROCCO_SCHOOLS } from '../data/moroccoSchools';
import {
  ExamRecord,
  GradeRecord,
  StudentRecord,
  VerificationSubmission,
} from '../types/acade';

export const RolePortals: React.FC<{ initialPortal?: 'parent' | 'teacher' | 'admin' }> = ({
  initialPortal,
}) => {
  const { user, profile, student, language, t, authFetch, isSuperAdminEmail, refreshUserData, accentColor } = useApp();

  const isAdminUser =
    isSuperAdminEmail ||
    profile?.role === 'SUPER_ADMIN' ||
    profile?.role === 'SCHOOL_ADMIN';
  const isTeacherUser =
    isAdminUser || profile?.role === 'TEACHER';

  const [portal, setPortal] = useState<'parent' | 'teacher' | 'admin'>(
    initialPortal || (isAdminUser ? 'admin' : isTeacherUser ? 'teacher' : 'parent')
  );

  // Admin Review Queue
  const [studentsQueue, setStudentsQueue] = useState<StudentRecord[]>([]);
  const [submissions, setSubmissions] = useState<VerificationSubmission[]>([]);
  const [reviewNotesMap, setReviewNotesMap] = useState<Record<string, string>>({});
  const [previewDoc, setPreviewDoc] = useState<{ url: string; mimeType: string; fileName: string } | null>(null);
  const [announcementTitle, setAnnouncementTitle] = useState('');
  const [announcementBody, setAnnouncementBody] = useState('');

  // Teacher Portal
  const [targetStudentId, setTargetStudentId] = useState(student?.userId || user?.uid || '');
  const [teacherSubject, setTeacherSubject] = useState('');
  const [teacherAssessment, setTeacherAssessment] = useState('');
  const [teacherGrade, setTeacherGrade] = useState('16');
  const [teacherMaxGrade, setTeacherMaxGrade] = useState('20');
  const [quizSubject, setQuizSubject] = useState('Physics');
  const [quizTopic, setQuizTopic] = useState('Newton Laws');
  const [generatedQuiz, setGeneratedQuiz] = useState<any>(null);
  const [generatingQuiz, setGeneratingQuiz] = useState(false);

  // Parent Portal
  const [childUidInput, setChildUidInput] = useState('');
  const [childSchoolId, setChildSchoolId] = useState(MOROCCO_SCHOOLS[0].id);
  const [guardianLinks, setGuardianLinks] = useState<Array<{ id: string; parentUid: string; studentId: string; schoolId: string; status: string }>>([]);
  const [linkedGrades, setLinkedGrades] = useState<GradeRecord[]>([]);
  const [linkedExams, setLinkedExams] = useState<ExamRecord[]>([]);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadAdminData = async () => {
    if (!user || !isAdminUser) return;
    try {
      const stuQuery =
        isSuperAdminEmail || profile?.role === 'SUPER_ADMIN'
          ? query(collection(db, 'students'), limit(50))
          : profile?.schoolId
          ? query(collection(db, 'students'), where('schoolId', '==', profile.schoolId), limit(50))
          : null;
      if (stuQuery) {
        const sSnap = await getDocs(stuQuery);
        setStudentsQueue(sSnap.docs.map((d) => d.data() as StudentRecord));
      }

      const subQuery =
        isSuperAdminEmail || profile?.role === 'SUPER_ADMIN'
          ? query(collection(db, 'verification_submissions'), limit(60))
          : profile?.schoolId
          ? query(
              collection(db, 'verification_submissions'),
              where('schoolId', '==', profile.schoolId),
              limit(60)
            )
          : null;
      if (subQuery) {
        const subSnap = await getDocs(subQuery);
        setSubmissions(
          subSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VerificationSubmission, 'id'>) }))
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'students');
    }
  };

  const loadParentLinks = async () => {
    if (!user) return;
    try {
      const asParent = await getDocs(
        query(collection(db, 'guardian_links'), where('parentUid', '==', user.uid), limit(20))
      );
      const asStudent = await getDocs(
        query(collection(db, 'guardian_links'), where('studentId', '==', user.uid), limit(20))
      );
      const merged = new Map<string, any>();
      for (const d of [...asParent.docs, ...asStudent.docs]) {
        merged.set(d.id, { id: d.id, ...d.data() });
      }
      const list = Array.from(merged.values());
      setGuardianLinks(list);

      const verifiedChild = list.find(
        (lk) => lk.parentUid === user.uid && lk.status === 'VERIFIED'
      );
      if (verifiedChild) {
        const gSnap = await getDocs(
          query(collection(db, 'students', verifiedChild.studentId, 'grades'), limit(30))
        );
        setLinkedGrades(gSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GradeRecord, 'id'>) })));
        const eSnap = await getDocs(
          query(collection(db, 'students', verifiedChild.studentId, 'exams'), limit(20))
        );
        setLinkedExams(eSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ExamRecord, 'id'>) })));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'guardian_links');
    }
  };

  useEffect(() => {
    if (portal === 'admin') void loadAdminData();
    if (portal === 'parent') void loadParentLinks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portal, user?.uid, isAdminUser]);

  const handleReviewStudent = async (
    targetStu: StudentRecord,
    decision: 'VERIFIED' | 'REQUIRES_CORRECTION' | 'REJECTED'
  ) => {
    if (!user) return;
    setErrorMessage(null);
    setStatusMessage(null);
    const notes = reviewNotesMap[targetStu.userId] || '';
    try {
      const updateStu: Record<string, unknown> = {
        verification: decision,
        reviewNotes: notes.slice(0, 950),
        reviewerId: user.uid,
        updatedAt: serverTimestamp(),
      };
      if (decision === 'VERIFIED') {
        updateStu.verifiedAt = serverTimestamp();
      }
      await updateDoc(doc(db, 'students', targetStu.userId), updateStu);

      const stuSubs = submissions.filter((s) => s.studentId === targetStu.userId);
      for (const sub of stuSubs) {
        await updateDoc(doc(db, 'verification_submissions', sub.id), {
          verificationStatus: decision,
          reviewNotes: notes.slice(0, 950),
          reviewerId: user.uid,
          reviewedAt: serverTimestamp(),
        });
      }

      await setDoc(doc(db, 'audit_logs', `audit_${Date.now()}`), {
        userId: user.uid,
        action: `STUDENT_VERIFICATION_${decision}`,
        resourceType: 'students',
        resourceId: targetStu.userId,
        createdAt: serverTimestamp(),
      });

      setStatusMessage(`Updated ${targetStu.firstName} ${targetStu.lastName} to ${decision}.`);
      await loadAdminData();
      if (targetStu.userId === user.uid) {
        await refreshUserData();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to update verification status.');
    }
  };

  const handleOpenSecureDocument = async (sub: VerificationSubmission) => {
    setErrorMessage(null);
    try {
      const res = await authFetch(`/api/verification/document/${sub.id}`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Could not retrieve document.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setPreviewDoc({ url, mimeType: sub.mimeType, fileName: sub.fileName });
    } catch (err: any) {
      setErrorMessage(err?.message || 'Document preview failed.');
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile || !announcementTitle.trim() || !announcementBody.trim()) return;
    const schoolId = profile.schoolId || student?.schoolId || MOROCCO_SCHOOLS[0].id;
    await setDoc(doc(db, 'school_announcements', `ann_${Date.now()}`), {
      schoolId,
      authorUid: user.uid,
      authorName: `${profile.firstName} ${profile.lastName}`,
      title: announcementTitle.trim().slice(0, 175),
      body: announcementBody.trim().slice(0, 1950),
      createdAt: serverTimestamp(),
    });
    setAnnouncementTitle('');
    setAnnouncementBody('');
    setStatusMessage('School announcement published.');
  };

  const handleTeacherEnterGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !targetStudentId.trim() || !teacherSubject.trim() || !teacherAssessment.trim()) return;
    setErrorMessage(null);
    try {
      const stuSnap = await getDoc(doc(db, 'students', targetStudentId.trim()));
      if (!stuSnap.exists()) {
        throw new Error('Target student UID not found.');
      }
      const stuData = stuSnap.data() as StudentRecord;
      await setDoc(doc(db, 'students', targetStudentId.trim(), 'grades', `grade_${Date.now()}`), {
        studentId: targetStudentId.trim(),
        schoolId: stuData.schoolId,
        subjectName: teacherSubject.trim().slice(0, 115),
        academicYear: stuData.academicYear || '2026/2027',
        semester: 'S1',
        assessmentName: teacherAssessment.trim().slice(0, 115),
        grade: Number(teacherGrade) || 0,
        maximumGrade: Number(teacherMaxGrade) || 20,
        sourceType: 'OFFICIAL_TEACHER',
        isVerified: true,
        enteredBy: user.uid,
        createdAt: serverTimestamp(),
      });
      setTeacherAssessment('');
      setStatusMessage('Official teacher grade saved & verified.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to enter grade.');
    }
  };

  const handleGenerateQuiz = async () => {
    setGeneratingQuiz(true);
    setErrorMessage(null);
    try {
      const res = await authFetch('/api/teacher/generate-quiz', {
        method: 'POST',
        body: JSON.stringify({
          subject: quizSubject,
          level: student?.educationalLevel || '2ème Année Baccalauréat',
          topic: quizTopic,
          count: 5,
          language,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Quiz generation failed.');
      setGeneratedQuiz(payload);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to generate quiz.');
    } finally {
      setGeneratingQuiz(false);
    }
  };

  const handleRequestGuardianLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !childUidInput.trim()) return;
    setErrorMessage(null);
    try {
      const linkId = `${user.uid}_${childUidInput.trim()}`;
      await setDoc(doc(db, 'guardian_links', linkId), {
        parentUid: user.uid,
        studentId: childUidInput.trim(),
        schoolId: childSchoolId,
        status: 'PENDING',
        createdAt: serverTimestamp(),
      });
      setChildUidInput('');
      setStatusMessage('Guardian link request submitted. Awaiting student or school admin confirmation.');
      await loadParentLinks();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to submit guardian request.');
    }
  };

  const handleApproveGuardianLink = async (linkId: string, nextStatus: 'VERIFIED' | 'REVOKED') => {
    await updateDoc(doc(db, 'guardian_links', linkId), { status: nextStatus });
    await loadParentLinks();
  };

  return (
    <div className="space-y-8">
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold flex items-center gap-2.5">
            <Users className="w-7 h-7 text-[#D4AF37]" />
            <span>{t('menuPortals')}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Role-restricted workspaces for Parents, Teachers, School Administrators, and Super Admin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 p-1 rounded-xl bg-slate-100 dark:bg-[#071224]">
          <button
            type="button"
            onClick={() => setPortal('parent')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              portal === 'parent'
                ? 'bg-[#0B192E] text-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#071224]'
                : 'text-slate-500'
            }`}
          >
            Parent Portal
          </button>
          <button
            type="button"
            onClick={() => setPortal('teacher')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              portal === 'teacher'
                ? 'bg-[#0B192E] text-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#071224]'
                : 'text-slate-500'
            }`}
          >
            Teacher Portal
          </button>
          {isAdminUser && (
            <button
              type="button"
              onClick={() => setPortal('admin')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                portal === 'admin'
                  ? 'bg-[#0B192E] text-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#071224]'
                  : 'text-slate-500'
              }`}
            >
              {t('adminReviewQueue')}
            </button>
          )}
        </div>
      </div>

      {statusMessage && (
        <div className="p-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-400">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-400">
          {errorMessage}
        </div>
      )}

      {/* ADMIN PORTAL */}
      {portal === 'admin' && isAdminUser && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-4">
            <h2 className="font-semibold text-base flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-[#D4AF37]" />
              <span>Student Verification Review Queue ({studentsQueue.length})</span>
            </h2>

            {studentsQueue.length === 0 ? (
              <p className="text-xs text-slate-500">No student verification submissions awaiting review.</p>
            ) : (
              <div className="space-y-4">
                {studentsQueue.map((stu) => {
                  const stuDocs = submissions.filter((s) => s.studentId === stu.userId);
                  return (
                    <div
                      key={stu.userId}
                      className="p-5 rounded-xl border border-slate-200 dark:border-[#1E3354] space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="text-xs font-semibold text-[#D4AF37]">
                            {stu.verification} · {stu.schoolName}
                          </div>
                          <div className="font-semibold text-base">
                            {stu.firstName} {stu.lastName}
                          </div>
                          <div className="text-xs text-slate-500 font-mono-tabular">
                            UID: {stu.userId} · Massar: {stu.massarCodeMasked || '—'} · {stu.educationalLevel} ({stu.className})
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {stuDocs.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => void handleOpenSecureDocument(d)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E3354] text-xs hover:border-[#D4AF37] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#D4AF37]" />
                            <span>
                              {d.documentType}: {d.fileName}
                            </span>
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-col md:flex-row gap-3 pt-2">
                        <input
                          type="text"
                          value={reviewNotesMap[stu.userId] || ''}
                          onChange={(e) =>
                            setReviewNotesMap((prev) => ({ ...prev, [stu.userId]: e.target.value }))
                          }
                          placeholder="Reviewer note (optional for approval, recommended for corrections)..."
                          className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleReviewStudent(stu, 'VERIFIED')}
                            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t('approveVerification')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReviewStudent(stu, 'REQUIRES_CORRECTION')}
                            className="px-3 py-2 rounded-lg border border-amber-500/50 text-amber-400 text-xs font-semibold cursor-pointer"
                          >
                            {t('requestCorrection')}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReviewStudent(stu, 'REJECTED')}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-rose-500/50 text-rose-400 text-xs font-semibold cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{t('rejectVerification')}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <form
            onSubmit={handlePublishAnnouncement}
            className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-3"
          >
            <h2 className="font-semibold text-base flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#D4AF37]" />
              <span>Publish School Announcement</span>
            </h2>
            <input
              type="text"
              required
              value={announcementTitle}
              onChange={(e) => setAnnouncementTitle(e.target.value)}
              placeholder="Announcement title"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
            />
            <textarea
              rows={3}
              required
              value={announcementBody}
              onChange={(e) => setAnnouncementBody(e.target.value)}
              placeholder="Message to verified students and parents..."
              className="w-full p-3 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
            />
            <button
              type="submit"
              style={{ backgroundColor: accentColor }}
              className="px-4 py-2 rounded-lg text-xs font-bold text-[#071224] cursor-pointer"
            >
              Publish Announcement
            </button>
          </form>
        </div>
      )}

      {/* TEACHER PORTAL */}
      {portal === 'teacher' && (
        <div className="space-y-6">
          {!isTeacherUser && (
            <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs text-amber-400">
              Your current account role is <strong>{profile?.role}</strong>. Teacher writes and quiz generation are strictly enforced on Firestore & server for verified Teachers and School Administrators.
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={handleTeacherEnterGrade}
              className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-3"
            >
              <h2 className="font-semibold text-base flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-[#D4AF37]" />
                <span>Enter Official Teacher Grade</span>
              </h2>
              <input
                type="text"
                required
                value={targetStudentId}
                onChange={(e) => setTargetStudentId(e.target.value)}
                placeholder="Verified Student UID"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs font-mono-tabular"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={teacherSubject}
                  onChange={(e) => setTeacherSubject(e.target.value)}
                  placeholder="Subject"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
                />
                <input
                  type="text"
                  required
                  value={teacherAssessment}
                  onChange={(e) => setTeacherAssessment(e.target.value)}
                  placeholder="Assessment Name"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
                />
                <input
                  type="number"
                  step="0.25"
                  value={teacherGrade}
                  onChange={(e) => setTeacherGrade(e.target.value)}
                  placeholder="Grade"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
                />
                <input
                  type="number"
                  step="0.5"
                  value={teacherMaxGrade}
                  onChange={(e) => setTeacherMaxGrade(e.target.value)}
                  placeholder="Max Grade"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={!isTeacherUser}
                style={{ backgroundColor: accentColor }}
                className="px-4 py-2.5 rounded-lg text-xs font-bold text-[#071224] disabled:opacity-40 cursor-pointer"
              >
                Save Official Grade
              </button>
            </form>

            <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-3">
              <h2 className="font-semibold text-base flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                <span>Teacher AI Quiz Generator</span>
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={quizSubject}
                  onChange={(e) => setQuizSubject(e.target.value)}
                  placeholder="Subject"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
                />
                <input
                  type="text"
                  value={quizTopic}
                  onChange={(e) => setQuizTopic(e.target.value)}
                  placeholder="Curriculum Topic"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
                />
              </div>
              <button
                type="button"
                disabled={!isTeacherUser || generatingQuiz}
                onClick={() => void handleGenerateQuiz()}
                style={{ backgroundColor: accentColor }}
                className="px-4 py-2.5 rounded-lg text-xs font-bold text-[#071224] disabled:opacity-40 cursor-pointer"
              >
                {generatingQuiz ? 'Generating Quiz...' : 'Generate Quiz'}
              </button>

              {generatedQuiz?.questions && (
                <div className="pt-3 space-y-2 max-h-60 overflow-y-auto text-xs">
                  <div className="font-bold text-[#D4AF37]">{generatedQuiz.quizTitle}</div>
                  {generatedQuiz.questions.map((q: any, i: number) => (
                    <div key={i} className="p-2.5 rounded-lg border border-slate-200 dark:border-[#1E3354]">
                      <div className="font-semibold">
                        {i + 1}. {q.question}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        Answer: {q.options?.[q.correctIndex]}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PARENT PORTAL */}
      {portal === 'parent' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-4">
            <h2 className="font-semibold text-base flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
              <span>Guardian Links & Approval</span>
            </h2>
            <p className="text-xs text-slate-500">
              Your UID (share with your parent/guardian to link):{' '}
              <span className="font-mono-tabular text-[#D4AF37] select-all">{user?.uid}</span>
            </p>

            <form onSubmit={handleRequestGuardianLink} className="space-y-3 pt-2">
              <input
                type="text"
                required
                value={childUidInput}
                onChange={(e) => setChildUidInput(e.target.value)}
                placeholder="Enter Student UID to request guardian access"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs font-mono-tabular"
              />
              <select
                value={childSchoolId}
                onChange={(e) => setChildSchoolId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-white dark:bg-[#071224] text-xs"
              >
                {MOROCCO_SCHOOLS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                style={{ backgroundColor: accentColor }}
                className="w-full py-2.5 rounded-lg text-xs font-bold text-[#071224] cursor-pointer"
              >
                Request Guardian Link
              </button>
            </form>

            <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-[#1E3354]">
              {guardianLinks.map((lk) => (
                <div
                  key={lk.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-[#1E3354] text-xs flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">Student: {lk.studentId}</div>
                    <div className="text-[11px] text-[#D4AF37]">Status: {lk.status}</div>
                  </div>
                  {lk.studentId === user?.uid && lk.status === 'PENDING' && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleApproveGuardianLink(lk.id, 'VERIFIED')}
                        className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleApproveGuardianLink(lk.id, 'REVOKED')}
                        className="px-2.5 py-1 rounded border border-rose-500/40 text-rose-400 cursor-pointer"
                      >
                        Deny
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-4">
            <h2 className="font-semibold text-base">Linked Student Academic Progress</h2>
            {linkedGrades.length === 0 && linkedExams.length === 0 ? (
              <p className="text-xs text-slate-500">{t('noAcademicRecords')}</p>
            ) : (
              <div className="space-y-4">
                {linkedGrades.map((g) => (
                  <div
                    key={g.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-[#1E3354] flex items-center justify-between text-xs"
                  >
                    <span>
                      {g.subjectName} · {g.assessmentName}
                    </span>
                    <span className="font-mono-tabular font-bold text-[#D4AF37]">
                      {g.grade}/{g.maximumGrade}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Secure Document Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-3xl w-full p-5 rounded-2xl border border-[#1E3354] bg-[#0B192E] text-white space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold">{previewDoc.fileName}</div>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(previewDoc.url);
                  setPreviewDoc(null);
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {previewDoc.mimeType === 'application/pdf' ? (
              <iframe src={previewDoc.url} title={previewDoc.fileName} className="w-full h-[520px] rounded-xl" />
            ) : (
              <img
                src={previewDoc.url}
                alt={previewDoc.fileName}
                className="max-h-[520px] mx-auto rounded-xl object-contain"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};
