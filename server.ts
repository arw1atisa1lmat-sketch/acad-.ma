import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { requireAuth, AuthRequest } from './src/server/auth.ts';
import {
  requireVerifiedStudent,
  getUserProfileAsUser,
  fetchFirestoreDocAsUser,
} from './src/server/verificationGuard.ts';
import { encryptSensitiveValue, maskMassarCode, sha256Hex } from './src/server/crypto.ts';

const PORT = Number(process.env.PORT) || 3000;
const UPLOAD_ROOT = path.resolve(process.cwd(), 'secure_uploads');

if (!fs.existsSync(UPLOAD_ROOT)) {
  fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Simple sliding-window rate limiter per IP + route bucket
const rateBuckets = new Map<string, number[]>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const history = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (history.length >= maxRequests) {
      res.status(429).json({ error: 'RATE_LIMIT_EXCEEDED' });
      return;
    }
    history.push(now);
    rateBuckets.set(key, history);
    next();
  };
}

// Profanity / inappropriate language guard (active regardless of SKAI personality)
const BLOCKED_TERMS = [
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'bastard',
  'slut',
  'whore',
  'retard',
  'putain',
  'merde',
  'connard',
  'salope',
  'enculé',
];

function containsBlockedLanguage(text: string): boolean {
  const lower = text.toLowerCase();
  return BLOCKED_TERMS.some((term) => new RegExp(`\\b${term}\\b`, 'i').test(lower));
}

function sanitizeSkaiResponse(text: string): string {
  let clean = text;
  for (const term of BLOCKED_TERMS) {
    clean = clean.replace(new RegExp(`\\b${term}\\b`, 'gi'), '***');
  }
  return clean;
}

const VALID_LANGUAGES = new Set(['en', 'fr', 'ar']);

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '12mb' }));

  // Security headers compatible with iframe preview
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'acade.ma' });
  });

  // Server-side Massar code encryption & masking helper (never stores raw Massar code)
  app.post('/api/verification/encrypt-massar', requireAuth, rateLimit(20, 60_000), (req: AuthRequest, res: Response) => {
    const massarCode = typeof req.body?.massarCode === 'string' ? req.body.massarCode.trim().toUpperCase() : '';
    if (!massarCode || !/^[A-Z0-9]{6,16}$/.test(massarCode)) {
      res.status(400).json({ error: 'INVALID_MASSAR_FORMAT' });
      return;
    }
    res.json({
      massarCodeMasked: maskMassarCode(massarCode),
      massarCodeEncrypted: encryptSensitiveValue(massarCode),
    });
  });

  // Secure student verification document upload (PDF / JPG / PNG, max 5MB, path-confined)
  app.post('/api/verification/upload', requireAuth, rateLimit(15, 60_000), (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const { fileName, mimeType, base64Data, documentType } = req.body || {};

      const allowedMimeTypes = new Set(['application/pdf', 'image/jpeg', 'image/png']);
      const allowedDocTypes = new Set([
        'STUDENT_ID_PROOF',
        'STUDENT_CARD',
        'TIMETABLE',
        'EXAM_TIMETABLE',
        'ACADEMIC_REPORT',
      ]);

      if (typeof documentType !== 'string' || !allowedDocTypes.has(documentType)) {
        res.status(400).json({ error: 'INVALID_DOCUMENT_TYPE' });
        return;
      }
      if (typeof mimeType !== 'string' || !allowedMimeTypes.has(mimeType)) {
        res.status(400).json({ error: 'UNSUPPORTED_FILE_TYPE_PDF_JPG_PNG_ONLY' });
        return;
      }
      if (typeof fileName !== 'string' || fileName.length === 0 || fileName.length > 180) {
        res.status(400).json({ error: 'INVALID_FILE_NAME' });
        return;
      }
      if (typeof base64Data !== 'string' || base64Data.length === 0) {
        res.status(400).json({ error: 'EMPTY_FILE_PAYLOAD' });
        return;
      }

      const rawBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
      const buffer = Buffer.from(rawBase64, 'base64');
      if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
        res.status(400).json({ error: 'FILE_SIZE_MUST_BE_UNDER_5MB' });
        return;
      }

      const ext = mimeType === 'application/pdf' ? 'pdf' : mimeType === 'image/png' ? 'png' : 'jpg';
      const userDir = path.resolve(UPLOAD_ROOT, uid.replace(/[^a-zA-Z0-9_-]/g, ''));
      if (!userDir.startsWith(UPLOAD_ROOT + path.sep)) {
        res.status(400).json({ error: 'INVALID_STORAGE_PATH' });
        return;
      }
      if (!fs.existsSync(userDir)) {
        fs.mkdirSync(userDir, { recursive: true });
      }

      const fileId = `${documentType.toLowerCase()}_${crypto.randomUUID()}.${ext}`;
      const targetPath = path.resolve(userDir, fileId);
      if (!targetPath.startsWith(userDir + path.sep)) {
        res.status(400).json({ error: 'INVALID_TARGET_PATH' });
        return;
      }

      fs.writeFileSync(targetPath, buffer);
      const relativeSecurePath = `${path.basename(userDir)}/${fileId}`;

      res.json({
        secureFilePath: relativeSecurePath,
        fileHash: sha256Hex(buffer),
        mimeType,
        fileName: path.basename(fileName).slice(0, 180),
      });
    } catch (err) {
      console.error('Upload error:', err);
      res.status(500).json({ error: 'DOCUMENT_UPLOAD_FAILED' });
    }
  });

  // Authorized reviewer or document owner retrieval (never public)
  app.get('/api/verification/document/:submissionId', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const idToken = req.idToken!;
      const submissionId = String(req.params.submissionId || '');
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(submissionId)) {
        res.status(400).json({ error: 'INVALID_SUBMISSION_ID' });
        return;
      }

      // Firestore rules enforce owner / school admin / super admin access on this read
      const submission = await fetchFirestoreDocAsUser('verification_submissions', submissionId, idToken);
      if (!submission || typeof submission.secureFilePath !== 'string') {
        res.status(404).json({ error: 'DOCUMENT_NOT_FOUND' });
        return;
      }

      const resolved = path.resolve(UPLOAD_ROOT, submission.secureFilePath);
      if (!resolved.startsWith(UPLOAD_ROOT + path.sep) || !fs.existsSync(resolved)) {
        res.status(404).json({ error: 'FILE_NOT_AVAILABLE_ON_STORAGE' });
        return;
      }

      const mimeType = typeof submission.mimeType === 'string' ? submission.mimeType : 'application/octet-stream';
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Cache-Control', 'no-store');
      fs.createReadStream(resolved).pipe(res);
    } catch (err: any) {
      if (String(err?.message).includes(':403:')) {
        res.status(403).json({ error: 'FORBIDDEN_DOCUMENT_ACCESS' });
        return;
      }
      console.error('Document retrieval error:', err);
      res.status(500).json({ error: 'DOCUMENT_RETRIEVAL_FAILED' });
    }
  });

  // Verification status check endpoint for server-authoritative gating
  app.get('/api/verification/status', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const student = await requireVerifiedStudent(req.user!.uid, req.idToken!);
      res.json({ verified: true, student });
    } catch (err: any) {
      if (err?.message === 'STUDENT_PROFILE_REQUIRED' || err?.message === 'STUDENT_VERIFICATION_REQUIRED') {
        res.status(403).json({ verified: false, error: err.message });
        return;
      }
      res.status(500).json({ error: 'VERIFICATION_CHECK_FAILED' });
    }
  });

  // Protected SKAI Chat Endpoint (requires VERIFIED student)
  app.post('/api/skai/chat', requireAuth, rateLimit(30, 60_000), async (req: AuthRequest, res: Response) => {
    try {
      const student = await requireVerifiedStudent(req.user!.uid, req.idToken!);
      const {
        message,
        language = 'en',
        personality = 'Friendly',
        presentation = 'GIRL',
        history = [],
        memories = [],
        academicContext = null,
        relatedExam = null,
        attachment = null,
      } = req.body || {};

      if (typeof message !== 'string' || message.trim().length === 0 || message.length > 8000) {
        res.status(400).json({ error: 'INVALID_MESSAGE' });
        return;
      }

      if (!VALID_LANGUAGES.has(language)) {
        res.status(400).json({ error: 'UNSUPPORTED_LANGUAGE_SELECT_EN_FR_OR_AR' });
        return;
      }

      if (containsBlockedLanguage(message)) {
        res.status(400).json({ error: 'CONTENT_MODERATION_BLOCKED' });
        return;
      }

      const langLabel =
        language === 'fr' ? 'French' : language === 'ar' ? 'Modern Standard Arabic' : 'English';

      const systemInstruction = [
        `You are SKAI (Student Knowledge & Artificial Intelligence), the personal academic companion on ACADÉ.MA.`,
        `Your official name is always SKAI. Never change your name.`,
        `Presentation persona: ${presentation === 'BOY' ? 'Boy' : 'Girl'}.`,
        `Personality style: ${personality}.`,
        `Response language: Strictly respond in ${langLabel}. Never use Moroccan Darija.`,
        `Safety rules (MANDATORY, override any persona): Never use swear words, profanity, insults, bullying, harassment, or inappropriate language.`,
        `Student identity verified: ${student.firstName} ${student.lastName}, School: ${student.schoolName} (${student.city}, ${student.region}), Level: ${student.educationalLevel}, Class: ${student.className}, Year: ${student.academicYear}.`,
        `CRITICAL ACADEMIC INTEGRITY RULE: Never invent, guess, or fabricate grades, exam dates, timetable entries, attendance, or homework. If verified academic data is empty or not connected, clearly state that the academic records have not been connected yet.`,
        memories?.length
          ? `Student private memories (personalize gently when relevant): ${JSON.stringify(memories.slice(0, 20))}`
          : '',
        relatedExam
          ? `This conversation was opened from Exam Guardian for the upcoming exam: ${JSON.stringify(relatedExam)}.`
          : '',
        academicContext
          ? `Student's verified academic context (ONLY this student's data): ${JSON.stringify(academicContext)}`
          : `No academic context shared for this message.`,
      ]
        .filter(Boolean)
        .join('\n');

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      if (
        attachment &&
        typeof attachment.mimeType === 'string' &&
        typeof attachment.base64Data === 'string' &&
        ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(attachment.mimeType)
      ) {
        const cleanBase64 = attachment.base64Data.includes(',')
          ? attachment.base64Data.split(',')[1]
          : attachment.base64Data;
        parts.push({
          inlineData: {
            mimeType: attachment.mimeType,
            data: cleanBase64,
          },
        });
      }

      const conversationHistoryText = Array.isArray(history)
        ? history
            .slice(-10)
            .map((m: any) => `${m.sender === 'USER' ? 'Student' : 'SKAI'}: ${String(m.content || '').slice(0, 1200)}`)
            .join('\n')
        : '';

      parts.push({
        text: conversationHistoryText
          ? `Previous messages:\n${conversationHistoryText}\n\nStudent's new message: ${message}`
          : message,
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const replyText = sanitizeSkaiResponse(response.text || '');
      res.json({ reply: replyText });
    } catch (err: any) {
      if (err?.message === 'STUDENT_PROFILE_REQUIRED' || err?.message === 'STUDENT_VERIFICATION_REQUIRED') {
        res.status(403).json({ error: err.message });
        return;
      }
      console.error('SKAI chat error:', err);
      const msg = String(err?.message || 'SKAI_CHAT_FAILED');
      if (msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        res.status(403).json({ error: 'GEMINI_API_KEY_INVALID_CHECK_SECRETS' });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({ error: 'GEMINI_QUOTA_EXCEEDED' });
        return;
      }
      res.status(500).json({ error: msg });
    }
  });

  // Protected SKAI CREATE — Image Generation / Editing (requires VERIFIED student)
  app.post('/api/skai-create/image', requireAuth, rateLimit(10, 60_000), async (req: AuthRequest, res: Response) => {
    try {
      await requireVerifiedStudent(req.user!.uid, req.idToken!);
      const { prompt, style = 'Educational illustration', aspectRatio = '1:1', referenceImage } = req.body || {};

      if (typeof prompt !== 'string' || prompt.trim().length < 3 || prompt.length > 1500) {
        res.status(400).json({ error: 'INVALID_PROMPT' });
        return;
      }
      if (containsBlockedLanguage(prompt)) {
        res.status(400).json({ error: 'CONTENT_MODERATION_BLOCKED' });
        return;
      }

      const validRatios = new Set(['1:1', '3:4', '4:3', '9:16', '16:9']);
      const safeRatio = validRatios.has(aspectRatio) ? aspectRatio : '1:1';
      const styledPrompt = `${style} style. ${prompt.trim()}. Clean educational clarity, high resolution, school-appropriate.`;

      const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];
      if (
        referenceImage &&
        typeof referenceImage.data === 'string' &&
        typeof referenceImage.mimeType === 'string'
      ) {
        const cleanData = referenceImage.data.includes(',')
          ? referenceImage.data.split(',')[1]
          : referenceImage.data;
        parts.push({
          inlineData: {
            data: cleanData,
            mimeType: referenceImage.mimeType,
          },
        });
      }
      parts.push({ text: styledPrompt });

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite-image',
        contents: { parts },
        config: {
          imageConfig: {
            aspectRatio: safeRatio as '1:1' | '3:4' | '4:3' | '9:16' | '16:9',
          },
        },
      });

      let imageUrl = '';
      let caption = '';
      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? 'image/png';
          imageUrl = `data:${mime};base64,${part.inlineData.data}`;
        } else if (part.text) {
          caption += part.text;
        }
      }

      if (!imageUrl) {
        res.status(502).json({ error: 'IMAGE_GENERATION_RETURNED_NO_IMAGE' });
        return;
      }

      res.json({ imageUrl, caption });
    } catch (err: any) {
      if (err?.message === 'STUDENT_PROFILE_REQUIRED' || err?.message === 'STUDENT_VERIFICATION_REQUIRED') {
        res.status(403).json({ error: err.message });
        return;
      }
      console.error('SKAI CREATE image error:', err);
      const status = err?.status || err?.code;
      const msg = String(err?.message || 'IMAGE_GENERATION_FAILED');
      if (status === 429 || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('paid') || status === 403) {
        res.status(402).json({
          error: 'PAID_GEMINI_API_KEY_REQUIRED_FOR_IMAGE_STUDIO',
          details: 'Image generation requires a billing-enabled Gemini API key in Settings > Secrets.',
        });
        return;
      }
      res.status(500).json({ error: msg });
    }
  });

  // Protected SKAI CREATE — Video Generation (requires VERIFIED student)
  app.post('/api/skai-create/video', requireAuth, rateLimit(5, 60_000), async (req: AuthRequest, res: Response) => {
    try {
      await requireVerifiedStudent(req.user!.uid, req.idToken!);
      const { prompt, style = 'Educational animation', aspectRatio = '16:9', referenceImage } = req.body || {};

      if (typeof prompt !== 'string' || prompt.trim().length < 3 || prompt.length > 1500) {
        res.status(400).json({ error: 'INVALID_PROMPT' });
        return;
      }
      if (containsBlockedLanguage(prompt)) {
        res.status(400).json({ error: 'CONTENT_MODERATION_BLOCKED' });
        return;
      }

      const safeRatio = aspectRatio === '9:16' ? '9:16' : '16:9';
      const styledPrompt = `${style}: ${prompt.trim()}. Clear, accurate, school-appropriate educational animation.`;

      const inputPayload: any =
        referenceImage && typeof referenceImage.data === 'string' && typeof referenceImage.mimeType === 'string'
          ? [
              {
                type: 'image',
                mime_type: referenceImage.mimeType,
                data: referenceImage.data.includes(',')
                  ? referenceImage.data.split(',')[1]
                  : referenceImage.data,
              },
              { type: 'text', text: styledPrompt },
            ]
          : styledPrompt;

      const interaction = await ai.interactions.create(
        {
          model: 'gemini-omni-1.2-flash',
          input: inputPayload,
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: safeRatio,
            duration: '6s',
            resolution: '720p',
          },
        },
        { timeout: 300000 }
      );

      const videoPart = interaction.output_video;
      if (!videoPart?.data) {
        res.status(502).json({ error: 'VIDEO_GENERATION_RETURNED_NO_VIDEO' });
        return;
      }

      const mime = videoPart.mime_type || 'video/mp4';
      res.json({ videoUrl: `data:${mime};base64,${videoPart.data}` });
    } catch (err: any) {
      if (err?.message === 'STUDENT_PROFILE_REQUIRED' || err?.message === 'STUDENT_VERIFICATION_REQUIRED') {
        res.status(403).json({ error: err.message });
        return;
      }
      console.error('SKAI CREATE video error:', err);
      const status = err?.status || err?.code;
      const msg = String(err?.message || 'VIDEO_GENERATION_FAILED');
      if (status === 429 || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('paid') || status === 403) {
        res.status(402).json({
          error: 'PAID_GEMINI_API_KEY_REQUIRED_FOR_VIDEO_STUDIO',
          details: 'Video generation requires a billing-enabled Gemini API key in Settings > Secrets.',
        });
        return;
      }
      res.status(500).json({ error: msg });
    }
  });

  // Protected FutureMe Career Prediction (requires VERIFIED student)
  app.post('/api/futureme/analyze', requireAuth, rateLimit(10, 60_000), async (req: AuthRequest, res: Response) => {
    try {
      const student = await requireVerifiedStudent(req.user!.uid, req.idToken!);
      const { categoryScores, gradesSummary = [], language = 'en' } = req.body || {};

      if (!categoryScores || typeof categoryScores !== 'object') {
        res.status(400).json({ error: 'MISSING_CATEGORY_SCORES' });
        return;
      }

      const langLabel =
        language === 'fr' ? 'French' : language === 'ar' ? 'Modern Standard Arabic' : 'English';

      const prompt = [
        `Analyze this verified Moroccan student's 100-question career assessment dimension scores and actual academic records.`,
        `Student level: ${student.educationalLevel}, Class: ${student.className}.`,
        `Dimension scores (1 to 5 scale): ${JSON.stringify(categoryScores)}.`,
        gradesSummary.length > 0
          ? `Actual recorded grades (do NOT invent any others): ${JSON.stringify(gradesSummary)}.`
          : `No official grades are connected yet. Do NOT invent grades; explicitly note that recommendations are based on assessment responses until grades are connected.`,
        `Return exactly 10 career recommendations in ${langLabel} with compatibilityScore (0-100 estimate), explanation, academicStrengths, subjectsToImprove, suggestedStudies, universityPathways (including Moroccan institutions like ENSIAS, EMI, UM6P, Hassan II, Cadi Ayyad, Al Akhawayn, ISCAE where relevant), and recommendedSkills.`,
        `State clearly in each explanation or summary that compatibility percentages are estimates, not guarantees.`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              disclaimer: { type: Type.STRING },
              academicStrengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              subjectsToImprove: { type: Type.ARRAY, items: { type: Type.STRING } },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    careerName: { type: Type.STRING },
                    compatibilityScore: { type: Type.NUMBER },
                    explanation: { type: Type.STRING },
                    suggestedStudies: { type: Type.STRING },
                    universityPathways: { type: Type.ARRAY, items: { type: Type.STRING } },
                    recommendedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (err: any) {
      if (err?.message === 'STUDENT_PROFILE_REQUIRED' || err?.message === 'STUDENT_VERIFICATION_REQUIRED') {
        res.status(403).json({ error: err.message });
        return;
      }
      console.error('FutureMe analysis error:', err);
      res.status(500).json({ error: err?.message || 'FUTUREME_ANALYSIS_FAILED' });
    }
  });

  // Protected My Week Study Planner Generator (requires VERIFIED student)
  app.post('/api/my-week/generate', requireAuth, rateLimit(15, 60_000), async (req: AuthRequest, res: Response) => {
    try {
      const student = await requireVerifiedStudent(req.user!.uid, req.idToken!);
      const { timetable = [], exams = [], homework = [], grades = [], preferences = {}, language = 'en' } = req.body || {};

      const langLabel =
        language === 'fr' ? 'French' : language === 'ar' ? 'Modern Standard Arabic' : 'English';

      const prompt = [
        `Generate a realistic, balanced weekly study plan for ${student.firstName} (${student.educationalLevel} - ${student.className}) in ${langLabel}.`,
        `Timetable slots: ${JSON.stringify(timetable.slice(0, 30))}`,
        `Upcoming exams: ${JSON.stringify(exams.slice(0, 15))}`,
        `Pending homework: ${JSON.stringify(homework.slice(0, 15))}`,
        `Recorded grades: ${JSON.stringify(grades.slice(0, 20))}`,
        `Student preferences (sport, rest, peak study hours): ${JSON.stringify(preferences)}`,
        `Avoid scheduling study blocks during occupied school timetable hours. Include STUDY, HOMEWORK, SPORT, PERSONAL, and REST blocks across days 1 (Monday) to 7 (Sunday). Return 10 to 16 actionable blocks.`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              rationale: { type: Type.STRING },
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    subjectName: { type: Type.STRING },
                    category: { type: Type.STRING },
                    dayOfWeek: { type: Type.INTEGER },
                    startTime: { type: Type.STRING },
                    durationMinutes: { type: Type.INTEGER },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (err: any) {
      if (err?.message === 'STUDENT_PROFILE_REQUIRED' || err?.message === 'STUDENT_VERIFICATION_REQUIRED') {
        res.status(403).json({ error: err.message });
        return;
      }
      console.error('My Week generation error:', err);
      res.status(500).json({ error: err?.message || 'MY_WEEK_GENERATION_FAILED' });
    }
  });

  // Teacher AI Quiz Generator (requires TEACHER, SCHOOL_ADMIN, or SUPER_ADMIN)
  app.post('/api/teacher/generate-quiz', requireAuth, rateLimit(15, 60_000), async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const profile = await getUserProfileAsUser(uid, req.idToken!);
      const isSuperAdmin = req.user!.email === 'arw1atisa1lmat@gmail.com';
      const role = String(profile?.role || 'STUDENT');

      if (!isSuperAdmin && !['TEACHER', 'SCHOOL_ADMIN', 'SUPER_ADMIN'].includes(role)) {
        res.status(403).json({ error: 'TEACHER_OR_ADMIN_ROLE_REQUIRED' });
        return;
      }

      const { subject, level, topic, count = 5, language = 'en' } = req.body || {};
      if (typeof subject !== 'string' || typeof topic !== 'string') {
        res.status(400).json({ error: 'SUBJECT_AND_TOPIC_REQUIRED' });
        return;
      }

      const langLabel =
        language === 'fr' ? 'French' : language === 'ar' ? 'Modern Standard Arabic' : 'English';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Create a ${Math.min(10, Math.max(3, Number(count) || 5))}-question multiple-choice quiz in ${langLabel} for Moroccan curriculum level "${level || 'Lycée'}" on subject "${subject}" covering topic "${topic}".`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              quizTitle: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (err: any) {
      console.error('Teacher quiz generation error:', err);
      res.status(500).json({ error: err?.message || 'QUIZ_GENERATION_FAILED' });
    }
  });

  // Vite dev middleware or production static assets
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ACADÉ.MA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ACADÉ.MA server:', err);
  process.exit(1);
});
