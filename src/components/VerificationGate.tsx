import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldAlert,
  Lock,
  Upload,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Search,
  LogOut,
  FileText,
  UserCheck,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useApp } from '../contexts/AppContext';
import { EDUCATIONAL_LEVELS, MOROCCO_REGIONS, MOROCCO_SCHOOLS } from '../data/moroccoSchools';
import { VerificationSubmission } from '../types/acade';
import { AppLanguage } from '../i18n/translations';

export const VerificationGate: React.FC<{ onOpenAdminReview?: () => void }> = ({
  onOpenAdminReview,
}) => {
  const {
    user,
    profile,
    student,
    t,
    language,
    setLanguage,
    signOut,
    refreshUserData,
    authFetch,
    isSuperAdminEmail,
  } = useApp();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Step 1: Personal info
  const [firstName, setFirstName] = useState(student?.firstName || profile?.firstName || '');
  const [lastName, setLastName] = useState(student?.lastName || profile?.lastName || '');
  const [dateOfBirth, setDateOfBirth] = useState(profile?.dateOfBirth || '');
  const [gender, setGender] = useState<'BOY' | 'GIRL'>(profile?.gender || 'GIRL');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl || '');

  // Step 2: Student & Exact School info
  const [massarCode, setMassarCode] = useState('');
  const [schoolStudentNumber, setSchoolStudentNumber] = useState(student?.schoolStudentNumber || '');
  const [region, setRegion] = useState(student?.region || MOROCCO_REGIONS[5].region);
  const [city, setCity] = useState(student?.city || 'Casablanca');
  const [schoolSearch, setSchoolSearch] = useState('');
  const [selectedSchoolId, setSelectedSchoolId] = useState(student?.schoolId || '');
  const [educationalLevel, setEducationalLevel] = useState(
    student?.educationalLevel || EDUCATIONAL_LEVELS[9]
  );
  const [className, setClassName] = useState(student?.className || '');
  const [academicYear, setAcademicYear] = useState(student?.academicYear || '2026/2027');

  // Step 3: Verification Documents
  const [submissions, setSubmissions] = useState<VerificationSubmission[]>([]);
  const [uploadingDocType, setUploadingDocType] = useState<string | null>(null);

  // Step 4: Law 09-08 Consent
  const [consentLaw, setConsentLaw] = useState<boolean>(Boolean(profile?.consentLaw0908));

  useEffect(() => {
    if (!user) return;
    const loadSubmissions = async () => {
      try {
        const q = query(
          collection(db, 'verification_submissions'),
          where('userId', '==', user.uid),
          limit(20)
        );
        const snap = await getDocs(q);
        setSubmissions(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VerificationSubmission, 'id'>) }))
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'verification_submissions');
      }
    };
    void loadSubmissions();
  }, [user]);

  const availableCities = useMemo(() => {
    return MOROCCO_REGIONS.find((r) => r.region === region)?.cities || [];
  }, [region]);

  const matchingSchools = useMemo(() => {
    return MOROCCO_SCHOOLS.filter((sch) => {
      const regionMatch = sch.region === region;
      const q = schoolSearch.trim().toLowerCase();
      const textMatch =
        !q || sch.name.toLowerCase().includes(q) || sch.city.toLowerCase().includes(q);
      return regionMatch && textMatch;
    });
  }, [region, schoolSearch]);

  const selectedSchool = useMemo(
    () => MOROCCO_SCHOOLS.find((s) => s.id === selectedSchoolId) || null,
    [selectedSchoolId]
  );

  const hasDoc = (docType: VerificationSubmission['documentType']) =>
    submissions.some((s) => s.documentType === docType);

  const missingChecklist = useMemo(() => {
    const items: { label: string; complete: boolean }[] = [
      { label: `${t('firstName')} & ${t('lastName')}`, complete: Boolean(firstName.trim() && lastName.trim()) },
      { label: t('dateOfBirth'), complete: Boolean(dateOfBirth) },
      { label: t('massarCode'), complete: Boolean(massarCode.trim() || student?.massarCodeEncrypted) },
      { label: t('exactSchool'), complete: Boolean(selectedSchoolId) },
      { label: `${t('educationalLevel')} & ${t('className')}`, complete: Boolean(educationalLevel && className.trim()) },
      { label: t('docStudentId'), complete: hasDoc('STUDENT_ID_PROOF') },
      { label: t('docTimetable'), complete: hasDoc('TIMETABLE') },
      { label: t('docExamTimetable'), complete: hasDoc('EXAM_TIMETABLE') },
      { label: t('stepConsent'), complete: consentLaw },
    ];
    return items;
  }, [firstName, lastName, dateOfBirth, massarCode, student, selectedSchoolId, educationalLevel, className, submissions, consentLaw, t]);

  const currentStatus = student?.verification || 'NOT_STARTED';

  const handleFileUpload = async (
    docType: VerificationSubmission['documentType'],
    file: File | undefined
  ) => {
    if (!file || !user) return;
    if (!selectedSchool) {
      setErrorMsg('Please select your exact school in Step 2 before uploading documents.');
      return;
    }
    setErrorMsg(null);
    setUploadingDocType(docType);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file.'));
        reader.readAsDataURL(file);
      });

      const res = await authFetch('/api/verification/upload', {
        method: 'POST',
        body: JSON.stringify({
          documentType: docType,
          fileName: file.name,
          mimeType: file.type,
          base64Data,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'Document upload failed.');
      }

      const submissionId = `${user.uid}_${docType.toLowerCase()}_${Date.now()}`;
      const submissionDoc = {
        studentId: user.uid,
        userId: user.uid,
        schoolId: selectedSchool.id,
        documentType: docType,
        fileName: payload.fileName,
        mimeType: payload.mimeType,
        fileHash: payload.fileHash,
        secureFilePath: payload.secureFilePath,
        verificationStatus: 'PENDING' as const,
        submittedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'verification_submissions', submissionId), submissionDoc);
        setSubmissions((prev) => [
          ...prev,
          { id: submissionId, ...submissionDoc },
        ]);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `verification_submissions/${submissionId}`);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Upload failed.');
    } finally {
      setUploadingDocType(null);
    }
  };

  const handleSaveOrSubmit = async (submitForReview: boolean) => {
    if (!user || !profile) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!firstName.trim() || !lastName.trim()) {
      setErrorMsg('First name and last name are required.');
      return;
    }
    if (!selectedSchool) {
      setErrorMsg('You must select and confirm your exact school.');
      return;
    }
    if (!className.trim()) {
      setErrorMsg('Please enter your class or section.');
      return;
    }

    if (submitForReview) {
      const incomplete = missingChecklist.filter((m) => !m.complete);
      if (incomplete.length > 0) {
        setErrorMsg(`Please complete all required fields: ${incomplete.map((i) => i.label).join(', ')}`);
        return;
      }
    }

    setSaving(true);
    try {
      let massarEncrypted = student?.massarCodeEncrypted || '';
      let massarMasked = student?.massarCodeMasked || '';

      if (massarCode.trim()) {
        const encRes = await authFetch('/api/verification/encrypt-massar', {
          method: 'POST',
          body: JSON.stringify({ massarCode: massarCode.trim() }),
        });
        const encJson = await encRes.json();
        if (!encRes.ok) {
          throw new Error(encJson.error || 'Invalid Massar code format (6-16 alphanumeric characters).');
        }
        massarEncrypted = encJson.massarCodeEncrypted;
        massarMasked = encJson.massarCodeMasked;
      }

      try {
        await setDoc(
          doc(db, 'profiles', user.uid),
          {
            uid: user.uid,
            email: profile.email,
            firstName: firstName.trim().slice(0, 80),
            lastName: lastName.trim().slice(0, 80),
            dateOfBirth,
            gender,
            phone: phone.trim().slice(0, 30),
            avatarUrl: avatarUrl.trim().slice(0, 2000),
            preferredLanguage: language,
            role: profile.role,
            consentLaw0908: consentLaw,
            createdAt: profile.createdAt || serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `profiles/${user.uid}`);
      }

      const nextStatus = submitForReview ? 'PENDING' : 'INCOMPLETE';
      const studentPayload: Record<string, unknown> = {
        userId: user.uid,
        firstName: firstName.trim().slice(0, 80),
        lastName: lastName.trim().slice(0, 80),
        schoolId: selectedSchool.id,
        schoolName: selectedSchool.name,
        region: selectedSchool.region,
        city: selectedSchool.city,
        schoolType: selectedSchool.schoolType,
        massarCodeMasked: massarMasked,
        massarCodeEncrypted: massarEncrypted,
        schoolStudentNumber: schoolStudentNumber.trim().slice(0, 64),
        educationalLevel,
        className: className.trim().slice(0, 80),
        academicYear,
        verification: nextStatus,
        updatedAt: serverTimestamp(),
      };
      if (!student) {
        studentPayload.createdAt = serverTimestamp();
      }

      try {
        await setDoc(doc(db, 'students', user.uid), studentPayload, { merge: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `students/${user.uid}`);
      }

      await refreshUserData();
      setSuccessMsg(
        submitForReview
          ? t('verificationPendingMsg')
          : 'Draft saved securely. Complete the remaining checklist items to submit.'
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to save verification submission.');
    } finally {
      setSaving(false);
    }
  };

  const statusVisual = () => {
    switch (currentStatus) {
      case 'PENDING':
      case 'UNDER_REVIEW':
        return { icon: Clock, text: t(`status${currentStatus}`), color: 'text-amber-400 border-amber-500/40 bg-amber-500/10' };
      case 'REQUIRES_CORRECTION':
        return { icon: AlertTriangle, text: t('statusREQUIRES_CORRECTION'), color: 'text-orange-400 border-orange-500/40 bg-orange-500/10' };
      case 'REJECTED':
        return { icon: XCircle, text: t('statusREJECTED'), color: 'text-rose-400 border-rose-500/40 bg-rose-500/10' };
      default:
        return { icon: ShieldAlert, text: t(`status${currentStatus}`), color: 'text-[#D4AF37] border-[#D4AF37]/40 bg-[#D4AF37]/10' };
    }
  };

  const StatusIcon = statusVisual().icon;

  return (
    <div className="min-h-screen bg-[#F8F7F3] dark:bg-[#071224] text-[#0B192E] dark:text-slate-100">
      <header className="border-b border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E]">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="font-display text-2xl font-bold text-[#0B192E] dark:text-[#D4AF37]">
            {t('brandName')}
          </div>
          <div className="flex items-center gap-3">
            {isSuperAdminEmail && onOpenAdminReview && (
              <button
                type="button"
                onClick={onOpenAdminReview}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#D4AF37] text-[#071224] hover:opacity-90 cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                <span>{t('adminReviewQueue')}</span>
              </button>
            )}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#071224]">
              {(['en', 'fr', 'ar'] as AppLanguage[]).map((lng) => (
                <button
                  key={lng}
                  type="button"
                  onClick={() => setLanguage(lng)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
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
              onClick={signOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] text-xs font-medium hover:border-[#D4AF37] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t('signOut')}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Sidebar: Mandatory Lock & Missing Checklist */}
        <aside className="lg:col-span-4 space-y-6">
          <div className={`p-5 rounded-2xl border ${statusVisual().color} space-y-2`}>
            <div className="flex items-center gap-2 text-xs font-semibold">
              <StatusIcon className="w-4 h-4" />
              <span>{t('statusLabel')}: {statusVisual().text}</span>
            </div>
            <p className="text-xs leading-relaxed opacity-90">{t('lockedNotice')}</p>
            {student?.reviewNotes && (
              <div className="pt-2 border-t border-current/20 text-xs">
                <strong>Reviewer Note:</strong> {student.reviewNotes}
              </div>
            )}
          </div>

          <div className="p-5 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-4">
            <h2 className="font-semibold text-sm">{t('missingChecklistTitle')}</h2>
            <ul className="space-y-2.5">
              {missingChecklist.map((item) => (
                <li key={item.label} className="flex items-center gap-2.5 text-xs">
                  {item.complete ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <Lock className="w-4 h-4 text-amber-500 shrink-0" />
                  )}
                  <span className={item.complete ? 'text-slate-500 line-through' : 'font-medium'}>
                    {item.label}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-5 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#D4AF37]">
              <Lock className="w-4 h-4" />
              <span>Protected Modules (Locked)</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-500 dark:text-slate-400">
              {[
                t('menuDashboard'),
                t('menuAcademics'),
                t('menuExams'),
                t('menuSkai'),
                t('menuSkaiCreate'),
                t('menuFutureMe'),
                t('menuMyWeek'),
                t('menuFocus'),
                t('menuLive'),
                t('menuDigitalId'),
              ].map((mod) => (
                <div key={mod} className="flex items-center gap-1.5 py-1">
                  <Lock className="w-3 h-3 opacity-60 shrink-0" />
                  <span className="truncate">{mod}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Main Wizard */}
        <section className="lg:col-span-8 p-6 md:p-8 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-6">
          <div className="space-y-1">
            <h1 className="font-display text-3xl font-bold">{t('verificationGateTitle')}</h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">{t('verificationGateSubtitle')}</p>
          </div>

          {/* Step Tabs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 p-1.5 rounded-xl bg-slate-100 dark:bg-[#071224]">
            {[
              { n: 1 as const, label: `1. ${t('stepPersonal')}` },
              { n: 2 as const, label: `2. ${t('stepStudentSchool')}` },
              { n: 3 as const, label: `3. ${t('stepDocuments')}` },
              { n: 4 as const, label: `4. ${t('stepConsent')}` },
            ].map((s) => (
              <button
                key={s.n}
                type="button"
                onClick={() => setStep(s.n)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold text-start truncate cursor-pointer transition-colors ${
                  step === s.n
                    ? 'bg-[#0B192E] text-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#071224]'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-400">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="p-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-400">
              {successMsg}
            </div>
          )}

          {step === 1 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5">{t('firstName')}</label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{t('lastName')}</label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{t('dateOfBirth')}</label>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{t('gender')}</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['BOY', 'GIRL'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGender(g)}
                      className={`py-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                        gender === g
                          ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]'
                          : 'border-slate-300 dark:border-[#1E3354]'
                      }`}
                    >
                      {g === 'BOY' ? t('genderBoy') : t('genderGirl')}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{t('phone')}</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+212 6..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{t('profilePhotoUrl')}</label>
                <input
                  type="url"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5">{t('massarCode')}</label>
                  <input
                    type="text"
                    value={massarCode}
                    onChange={(e) => setMassarCode(e.target.value.toUpperCase())}
                    placeholder={student?.massarCodeMasked ? `Saved: ${student.massarCodeMasked}` : 'e.g. R130000000'}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">{t('schoolStudentNumber')}</label>
                  <input
                    type="text"
                    value={schoolStudentNumber}
                    onChange={(e) => setSchoolStudentNumber(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">{t('region')}</label>
                  <select
                    value={region}
                    onChange={(e) => {
                      const nextReg = e.target.value;
                      setRegion(nextReg);
                      const firstCity = MOROCCO_REGIONS.find((r) => r.region === nextReg)?.cities[0] || '';
                      setCity(firstCity);
                      setSelectedSchoolId('');
                    }}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-white dark:bg-[#071224] text-sm"
                  >
                    {MOROCCO_REGIONS.map((r) => (
                      <option key={r.region} value={r.region}>
                        {r.region}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">{t('city')}</label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-white dark:bg-[#071224] text-sm"
                  >
                    {availableCities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium">{t('exactSchool')}</label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={schoolSearch}
                    onChange={(e) => setSchoolSearch(e.target.value)}
                    placeholder={t('searchSchoolPlaceholder')}
                    className="w-full ps-9 pe-4 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-48 overflow-y-auto pt-1">
                  {matchingSchools.map((sch) => (
                    <button
                      key={sch.id}
                      type="button"
                      onClick={() => {
                        setSelectedSchoolId(sch.id);
                        setCity(sch.city);
                      }}
                      className={`p-3 rounded-xl border text-start cursor-pointer transition-colors ${
                        selectedSchoolId === sch.id
                          ? 'border-[#D4AF37] bg-[#D4AF37]/15'
                          : 'border-slate-200 dark:border-[#1E3354] hover:border-[#D4AF37]/60'
                      }`}
                    >
                      <div className="text-xs font-semibold">{sch.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {sch.schoolType} · {sch.city}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5">{t('educationalLevel')}</label>
                  <select
                    value={educationalLevel}
                    onChange={(e) => setEducationalLevel(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-white dark:bg-[#071224] text-sm"
                  >
                    {EDUCATIONAL_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">{t('className')}</label>
                  <input
                    type="text"
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    placeholder="e.g. 2BAC-SM-A"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">{t('academicYear')}</label>
                  <select
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-white dark:bg-[#071224] text-sm"
                  >
                    <option value="2025/2026">2025/2026</option>
                    <option value="2026/2027">2026/2027</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              {(
                [
                  { type: 'STUDENT_ID_PROOF' as const, label: t('docStudentId'), required: true },
                  { type: 'TIMETABLE' as const, label: t('docTimetable'), required: true },
                  { type: 'EXAM_TIMETABLE' as const, label: t('docExamTimetable'), required: true },
                  { type: 'STUDENT_CARD' as const, label: t('docStudentCard'), required: false },
                  { type: 'ACADEMIC_REPORT' as const, label: t('docAcademicReport'), required: false },
                ] as const
              ).map((docItem) => {
                const uploaded = submissions.filter((s) => s.documentType === docItem.type);
                return (
                  <div
                    key={docItem.type}
                    className="p-4 rounded-xl border border-slate-200 dark:border-[#1E3354] flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-sm font-medium">
                        <FileText className="w-4 h-4 text-[#D4AF37]" />
                        <span>{docItem.label}</span>
                      </div>
                      {uploaded.length > 0 ? (
                        <div className="text-xs text-emerald-500">
                          Uploaded: {uploaded[uploaded.length - 1].fileName} ({uploaded[uploaded.length - 1].verificationStatus})
                        </div>
                      ) : (
                        <div className="text-xs text-slate-500">PDF, JPG, or PNG · Max 5 MB</div>
                      )}
                    </div>
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#D4AF37]/50 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37]/10 cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadingDocType === docItem.type ? 'Uploading...' : 'Select File'}
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                        className="hidden"
                        onChange={(e) => handleFileUpload(docItem.type, e.target.files?.[0])}
                      />
                    </label>
                  </div>
                );
              })}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E3354] space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <div><strong>Student:</strong> {firstName} {lastName}</div>
                <div><strong>School:</strong> {selectedSchool ? `${selectedSchool.name} (${selectedSchool.city}, ${selectedSchool.region})` : 'Not selected'}</div>
                <div><strong>Level & Class:</strong> {educationalLevel} · {className || 'Not set'} · {academicYear}</div>
                <div><strong>Uploaded Documents:</strong> {submissions.length} file(s)</div>
              </div>

              <label className="flex items-start gap-3 p-4 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentLaw}
                  onChange={(e) => setConsentLaw(e.target.checked)}
                  className="mt-0.5 accent-[#D4AF37]"
                />
                <span className="text-xs leading-relaxed">{t('consentLawText')}</span>
              </label>
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 dark:border-[#1E3354] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] text-xs font-medium cursor-pointer"
                >
                  Back
                </button>
              )}
              {step < 4 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
                  className="px-4 py-2 rounded-lg bg-slate-200 dark:bg-[#122442] text-xs font-semibold cursor-pointer"
                >
                  Next Step
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveOrSubmit(false)}
                className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E3354] text-xs font-semibold hover:border-[#D4AF37] cursor-pointer"
              >
                {t('saveDraft')}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveOrSubmit(true)}
                className="px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#071224] text-xs font-bold hover:opacity-90 cursor-pointer"
              >
                {saving ? 'Submitting...' : t('submitVerification')}
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
