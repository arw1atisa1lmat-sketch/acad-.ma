export type VerificationStatus =
  | 'NOT_STARTED'
  | 'INCOMPLETE'
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'VERIFIED'
  | 'REJECTED'
  | 'REQUIRES_CORRECTION';

export type UserRole = 'STUDENT' | 'PARENT' | 'TEACHER' | 'SCHOOL_ADMIN' | 'SUPER_ADMIN';

export type ThemePresetId =
  | 'navy-gold'
  | 'soft-pink'
  | 'burgundy'
  | 'lavender'
  | 'baby-blue'
  | 'cream'
  | 'sage-green'
  | 'rose-gold'
  | 'black'
  | 'white'
  | 'custom';

export interface UserProfile {
  uid: string;
  email: string;
  firstName: string;
  lastName: string;
  dateOfBirth?: string;
  gender?: 'BOY' | 'GIRL';
  phone?: string;
  avatarUrl?: string;
  preferredLanguage: 'en' | 'fr' | 'ar';
  role: UserRole;
  schoolId?: string;
  mfaEnabled?: boolean;
  consentLaw0908: boolean;
  consentRecording?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentRecord {
  userId: string;
  firstName: string;
  lastName: string;
  schoolId: string;
  schoolName: string;
  region: string;
  city: string;
  schoolType?: string;
  massarCodeMasked?: string;
  massarCodeEncrypted?: string;
  schoolStudentNumber?: string;
  educationalLevel: string;
  className: string;
  academicYear: string;
  verification: VerificationStatus;
  reviewNotes?: string;
  reviewerId?: string;
  verifiedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VerificationSubmission {
  id: string;
  studentId: string;
  userId: string;
  schoolId: string;
  documentType:
    | 'STUDENT_ID_PROOF'
    | 'STUDENT_CARD'
    | 'TIMETABLE'
    | 'EXAM_TIMETABLE'
    | 'ACADEMIC_REPORT';
  fileName: string;
  mimeType: string;
  fileHash?: string;
  secureFilePath: string;
  verificationStatus: VerificationStatus;
  reviewNotes?: string;
  reviewerId?: string;
  submittedAt?: unknown;
  reviewedAt?: unknown;
}

export interface GradeRecord {
  id: string;
  studentId: string;
  schoolId: string;
  subjectName: string;
  academicYear: string;
  semester: 'S1' | 'S2' | 'REGIONAL' | 'NATIONAL';
  assessmentName: string;
  grade: number;
  maximumGrade: number;
  coefficient?: number;
  sourceType: 'OFFICIAL_TEACHER' | 'OFFICIAL_IMPORT' | 'STUDENT_UPLOADED';
  isVerified: boolean;
  enteredBy?: string;
  createdAt?: unknown;
}

export interface TimetableEntry {
  id: string;
  studentId: string;
  subjectName: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  classroom?: string;
  teacherName?: string;
  academicYear?: string;
  sourceType: 'OFFICIAL_SCHOOL' | 'STUDENT_UPLOADED';
  isVerified: boolean;
}

export interface ExamRecord {
  id: string;
  studentId: string;
  subjectName: string;
  title: string;
  examDate: string;
  startTime?: string;
  endTime?: string;
  classroom?: string;
  teacherName?: string;
  topics?: string;
  preparationStatus: 'NOT_STARTED' | 'IN_PROGRESS' | 'READY';
  isVerified: boolean;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  attendanceDate: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
  subjectName?: string;
  sourceType: 'OFFICIAL_TEACHER' | 'ONLINE_CLASSROOM';
}

export interface HomeworkItem {
  id: string;
  studentId: string;
  subjectName: string;
  title: string;
  description?: string;
  dueDate?: string;
  completed: boolean;
  sourceType: 'OFFICIAL_TEACHER' | 'STUDENT_ADDED';
}

export interface SkaiPreferences {
  studentId: string;
  personality: string;
  presentation: 'BOY' | 'GIRL';
  avatarId?: string;
  chatColor?: string;
  theme: string;
  memoryEnabled: boolean;
  academicContextEnabled: boolean;
}

export interface SkaiConversation {
  id: string;
  studentId: string;
  title: string;
  relatedExamId?: string;
  lastMessagePreview?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SkaiMessage {
  id: string;
  studentId: string;
  conversationId: string;
  sender: 'USER' | 'SKAI';
  content: string;
  attachmentName?: string;
  createdAt?: unknown;
}

export interface SkaiMemory {
  id: string;
  studentId: string;
  memoryContent: string;
  category?: string;
  createdAt?: unknown;
}

export interface CareerRecommendation {
  careerName: string;
  compatibilityScore: number;
  explanation: string;
  suggestedStudies: string;
  universityPathways: string[];
  recommendedSkills: string[];
}

export interface StudyTask {
  id: string;
  studentId: string;
  title: string;
  subjectName?: string;
  category: 'STUDY' | 'HOMEWORK' | 'SPORT' | 'PERSONAL' | 'REST';
  dayOfWeek: number;
  startTime: string;
  durationMinutes: number;
  completed: boolean;
}

export interface FocusSession {
  id: string;
  studentId: string;
  subjectName?: string;
  durationMinutes: number;
  sessionType: 'STUDY' | 'SHORT_BREAK' | 'LONG_BREAK';
  completed: boolean;
  startedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  studentId: string;
  title: string;
  message: string;
  notificationType: 'EXAM_REMINDER' | 'VERIFICATION' | 'ANNOUNCEMENT' | 'CLASSROOM';
  relatedExamId?: string;
  daysBefore?: number;
  dedupeKey?: string;
  read: boolean;
  createdAt?: unknown;
}

export interface GeneratedMediaItem {
  id: string;
  studentId: string;
  title: string;
  mediaType: 'IMAGE' | 'VIDEO';
  style?: string;
  prompt: string;
  dataUrl?: string;
  favorite: boolean;
  generationStatus: 'COMPLETED' | 'FAILED' | 'PENDING';
  createdAt?: unknown;
}

export interface VirtualClassroom {
  id: string;
  schoolId: string;
  teacherId: string;
  teacherName: string;
  title: string;
  subjectName: string;
  className?: string;
  startsAt?: string;
  meetingProvider?: string;
  roomCode: string;
  recordingConsentRequired: boolean;
  isActive: boolean;
}
