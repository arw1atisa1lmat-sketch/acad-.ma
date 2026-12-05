import React, { useEffect, useMemo, useState } from 'react';
import { Compass, Sparkles, GraduationCap, AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useApp } from '../contexts/AppContext';
import { FUTURE_ME_CATEGORIES, FUTURE_ME_QUESTIONS } from '../data/futureMeQuestions';
import { CareerRecommendation, GradeRecord } from '../types/acade';

const PAGE_SIZE = 10;

export const FutureMeCareer: React.FC<{ grades: GradeRecord[] }> = ({ grades }) => {
  const { user, student, language, t, authFetch, accentColor } = useApp();

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [page, setPage] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [recommendations, setRecommendations] = useState<CareerRecommendation[]>([]);
  const [academicStrengths, setAcademicStrengths] = useState<string[]>([]);
  const [subjectsToImprove, setSubjectsToImprove] = useState<string[]>([]);
  const [disclaimer, setDisclaimer] = useState<string>('');

  useEffect(() => {
    if (!user || student?.verification !== 'VERIFIED') return;
    const loadAssessment = async () => {
      try {
        const snap = await getDoc(doc(db, 'students', user.uid, 'career_assessments', 'main'));
        if (snap.exists()) {
          const data = snap.data();
          if (data.answers && typeof data.answers === 'object') {
            setAnswers(data.answers as Record<string, number>);
          }
          if (Array.isArray(data.recommendations)) {
            setRecommendations(data.recommendations as CareerRecommendation[]);
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `students/${user.uid}/career_assessments/main`);
      }
    };
    void loadAssessment();
  }, [user, student?.verification]);

  const filteredQuestions = useMemo(() => {
    if (selectedCategory === 'ALL') return FUTURE_ME_QUESTIONS;
    return FUTURE_ME_QUESTIONS.filter((q) => q.category === selectedCategory);
  }, [selectedCategory]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const currentQuestions = filteredQuestions.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const answeredCount = Object.keys(answers).length;

  const saveProgress = async (nextAnswers: Record<string, number>, nextRecs?: CareerRecommendation[]) => {
    if (!user) return;
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        studentId: user.uid,
        answers: nextAnswers,
        answeredCount: Object.keys(nextAnswers).length,
        updatedAt: serverTimestamp(),
      };
      if (nextRecs && nextRecs.length > 0) {
        payload.recommendations = nextRecs.slice(0, 15);
      } else if (recommendations.length > 0) {
        payload.recommendations = recommendations.slice(0, 15);
      }
      await setDoc(doc(db, 'students', user.uid, 'career_assessments', 'main'), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `students/${user.uid}/career_assessments/main`);
    } finally {
      setSaving(false);
    }
  };

  const handleSelectAnswer = (qId: string, score: number) => {
    const next = { ...answers, [qId]: score };
    setAnswers(next);
  };

  const handleAnalyze = async () => {
    if (!user || analyzing) return;
    if (answeredCount < 20) {
      setErrorMsg(
        `Please answer at least 20 questions (all 100 recommended for highest precision). Currently answered: ${answeredCount}/100.`
      );
      return;
    }
    setErrorMsg(null);
    setAnalyzing(true);
    try {
      const categoryTotals = new Map<string, { sum: number; count: number }>();
      for (const q of FUTURE_ME_QUESTIONS) {
        const val = answers[q.id];
        if (typeof val === 'number') {
          const prev = categoryTotals.get(q.category) || { sum: 0, count: 0 };
          categoryTotals.set(q.category, { sum: prev.sum + val, count: prev.count + 1 });
        }
      }
      const categoryScores: Record<string, number> = {};
      for (const [cat, stats] of categoryTotals.entries()) {
        categoryScores[cat] = Math.round((stats.sum / stats.count) * 100) / 100;
      }

      const gradesSummary = grades.slice(0, 25).map((g) => ({
        subject: g.subjectName,
        grade: g.grade,
        maximumGrade: g.maximumGrade,
        semester: g.semester,
        isVerified: g.isVerified,
      }));

      const res = await authFetch('/api/futureme/analyze', {
        method: 'POST',
        body: JSON.stringify({ categoryScores, gradesSummary, language }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'FutureMe analysis failed.');
      }

      const recs = Array.isArray(payload.recommendations) ? payload.recommendations : [];
      setRecommendations(recs);
      setAcademicStrengths(Array.isArray(payload.academicStrengths) ? payload.academicStrengths : []);
      setSubjectsToImprove(Array.isArray(payload.subjectsToImprove) ? payload.subjectsToImprove : []);
      setDisclaimer(String(payload.disclaimer || t('futureMeDisclaimer')));

      await saveProgress(answers, recs);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to generate career analysis.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold flex items-center gap-2.5">
            <Compass className="w-7 h-7 text-[#D4AF37]" />
            <span>{t('futureMeTitle')}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            100-question multidimensional profile + connected academic records ({grades.length} grade entries connected).
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-end">
            <div className="text-sm font-bold font-mono-tabular">{answeredCount} / 100</div>
            <div className="text-[11px] text-slate-500">Questions Answered</div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveProgress(answers)}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] text-xs font-semibold hover:border-[#D4AF37] cursor-pointer"
          >
            {saving ? 'Saving...' : t('saveDraft')}
          </button>
          <button
            type="button"
            disabled={analyzing}
            onClick={() => void handleAnalyze()}
            style={{ backgroundColor: accentColor }}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-[#071224] hover:opacity-90 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{analyzing ? 'Analyzing...' : t('futureMeAnalyze')}</span>
          </button>
        </div>
      </div>

      {/* Estimate Disclaimer */}
      <div className="p-4 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/5 text-xs flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
        <span>{disclaimer || t('futureMeDisclaimer')}</span>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-400">
          {errorMsg}
        </div>
      )}

      {/* Recommendations Display */}
      {recommendations.length > 0 && (
        <div className="space-y-6">
          {(academicStrengths.length > 0 || subjectsToImprove.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-2">
                <div className="text-xs font-semibold text-emerald-500">Academic & Profile Strengths</div>
                <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {academicStrengths.map((s, idx) => (
                    <li key={idx}>• {s}</li>
                  ))}
                </ul>
              </div>
              <div className="p-5 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-2">
                <div className="text-xs font-semibold text-amber-400">Focus Areas to Strengthen</div>
                <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {subjectsToImprove.map((s, idx) => (
                    <li key={idx}>• {s}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recommendations.map((rec, idx) => (
              <div
                key={`${rec.careerName}_${idx}`}
                className="p-5 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] text-[#D4AF37] font-semibold">Rank #{idx + 1}</div>
                    <h3 className="font-display text-xl font-bold">{rec.careerName}</h3>
                  </div>
                  <div className="text-end shrink-0">
                    <div className="text-lg font-bold font-mono-tabular text-[#D4AF37]">
                      ~{Math.round(rec.compatibilityScore)}%
                    </div>
                    <div className="text-[10px] text-slate-500">Estimate</div>
                  </div>
                </div>

                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#122442] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, Math.max(5, rec.compatibilityScore))}%`,
                      backgroundColor: accentColor,
                    }}
                  />
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {rec.explanation}
                </p>

                <div className="text-xs space-y-1 pt-1">
                  <div>
                    <strong className="text-slate-400">Suggested Studies:</strong> {rec.suggestedStudies}
                  </div>
                  <div className="flex items-start gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-[#D4AF37] shrink-0 mt-0.5" />
                    <span>
                      <strong>Pathways:</strong> {(rec.universityPathways || []).join(' · ')}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Skills: {(rec.recommendedSkills || []).join(' · ')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Questionnaire */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setPage(0);
            }}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-white dark:bg-[#071224] text-xs font-medium"
          >
            <option value="ALL">All 16 Dimensions (100 Questions)</option>
            {FUTURE_ME_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="p-1.5 rounded-lg border border-slate-300 dark:border-[#1E3354] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono-tabular">
              Page {page + 1} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="p-1.5 rounded-lg border border-slate-300 dark:border-[#1E3354] disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {currentQuestions.map((q) => {
            const val = answers[q.id];
            const promptText = language === 'fr' ? q.fr : language === 'ar' ? q.ar : q.en;
            return (
              <div
                key={q.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-[#1E3354] flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-[#D4AF37]">
                    #{q.index} · {q.category}
                  </div>
                  <div className="text-sm font-medium">{promptText}</div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {[1, 2, 3, 4, 5].map((score) => (
                    <button
                      key={score}
                      type="button"
                      onClick={() => handleSelectAnswer(q.id, score)}
                      className={`w-9 h-9 rounded-lg border text-xs font-bold font-mono-tabular cursor-pointer transition-colors ${
                        val === score
                          ? 'border-[#D4AF37] bg-[#D4AF37] text-[#071224]'
                          : 'border-slate-300 dark:border-[#1E3354] hover:border-[#D4AF37]/60'
                      }`}
                      title={
                        score === 1
                          ? 'Strongly Disagree'
                          : score === 5
                          ? 'Strongly Agree'
                          : `Score ${score}`
                      }
                    >
                      {score}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
