import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Brain,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Search,
  Send,
  Sliders,
  Sparkles,
  Trash2,
  Wand2,
  X,
  Edit3,
  Check,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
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
import {
  ExamRecord,
  GradeRecord,
  HomeworkItem,
  SkaiConversation,
  SkaiMemory,
  SkaiMessage,
  SkaiPreferences,
  TimetableEntry,
} from '../types/acade';

const PERSONALITIES = [
  'Friendly',
  'Funny and motivating',
  'Calm and patient',
  'Intelligent and analytical',
  'Strict study coach',
  'Professional',
  'Creative',
  'Supportive',
];

const CHAT_THEMES: Array<{ id: string; label: string; bubbleBg: string; bubbleText: string }> = [
  { id: 'navy-gold', label: 'Navy & Gold', bubbleBg: '#D4AF37', bubbleText: '#071224' },
  { id: 'emerald', label: 'Emerald Mint', bubbleBg: '#10B981', bubbleText: '#052E16' },
  { id: 'rose', label: 'Rose Velvet', bubbleBg: '#F472B6', bubbleText: '#0F172A' },
  { id: 'lavender', label: 'Lavender Glow', bubbleBg: '#A78BFA', bubbleText: '#0F172A' },
  { id: 'sky', label: 'Atlas Blue', bubbleBg: '#38BDF8', bubbleText: '#082F49' },
];

interface Props {
  grades: GradeRecord[];
  exams: ExamRecord[];
  timetable: TimetableEntry[];
  homework: HomeworkItem[];
  relatedExam?: ExamRecord | null;
  onClearRelatedExam?: () => void;
  onOpenCreate?: (prompt?: string) => void;
}

export const SkaiAssistant: React.FC<Props> = ({
  grades,
  exams,
  timetable,
  homework,
  relatedExam,
  onClearRelatedExam,
  onOpenCreate,
}) => {
  const { user, student, language, t, authFetch } = useApp();

  const [conversations, setConversations] = useState<SkaiConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SkaiMessage[]>([]);
  const [memories, setMemories] = useState<SkaiMemory[]>([]);
  const [prefs, setPrefs] = useState<SkaiPreferences>({
    studentId: user?.uid || '',
    personality: 'Friendly',
    presentation: 'GIRL',
    chatColor: '#D4AF37',
    theme: 'navy-gold',
    memoryEnabled: true,
    academicContextEnabled: true,
  });

  const [searchConv, setSearchConv] = useState('');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rightDrawer, setRightDrawer] = useState<'none' | 'prefs' | 'memory'>('none');

  // Attachment & Voice
  const [attachment, setAttachment] = useState<{
    name: string;
    mimeType: string;
    base64Data: string;
  } | null>(null);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Memory CRUD state
  const [newMemoryText, setNewMemoryText] = useState('');
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [editingMemoryText, setEditingMemoryText] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const loadInitialData = async () => {
    if (!user || student?.verification !== 'VERIFIED') return;
    try {
      const prefSnap = await getDoc(doc(db, 'students', user.uid, 'skai_preferences', 'default'));
      if (prefSnap.exists()) {
        setPrefs(prefSnap.data() as SkaiPreferences);
      }

      const convSnap = await getDocs(
        query(collection(db, 'students', user.uid, 'skai_conversations'), orderBy('updatedAt', 'desc'), limit(40))
      );
      const loadedConvs = convSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SkaiConversation, 'id'>),
      }));
      setConversations(loadedConvs);
      if (loadedConvs.length > 0 && !activeConvId) {
        setActiveConvId(loadedConvs[0].id);
      }

      const memSnap = await getDocs(
        query(collection(db, 'students', user.uid, 'skai_memories'), orderBy('updatedAt', 'desc'), limit(50))
      );
      setMemories(
        memSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SkaiMemory, 'id'>) }))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `students/${user.uid}/skai_conversations`);
    }
  };

  useEffect(() => {
    void loadInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, student?.verification]);

  // Load messages for active conversation
  useEffect(() => {
    if (!user || !activeConvId || student?.verification !== 'VERIFIED') {
      setMessages([]);
      return;
    }
    const fetchMsgs = async () => {
      try {
        const msgSnap = await getDocs(
          query(
            collection(db, 'students', user.uid, 'skai_conversations', activeConvId, 'messages'),
            orderBy('createdAt', 'asc'),
            limit(100)
          )
        );
        setMessages(
          msgSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SkaiMessage, 'id'>) }))
        );
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.LIST,
          `students/${user.uid}/skai_conversations/${activeConvId}/messages`
        );
      }
    };
    void fetchMsgs();
  }, [user, activeConvId, student?.verification]);

  // Handle incoming exam prep request from Exam Guardian
  useEffect(() => {
    if (!relatedExam || !user || student?.verification !== 'VERIFIED') return;
    const openExamConv = async () => {
      const existing = conversations.find((c) => c.relatedExamId === relatedExam.id);
      if (existing) {
        setActiveConvId(existing.id);
      } else {
        const convId = `conv_exam_${relatedExam.id}_${Date.now()}`;
        const newConv = {
          studentId: user.uid,
          title: `Exam Prep: ${relatedExam.subjectName} — ${relatedExam.title}`.slice(0, 175),
          relatedExamId: relatedExam.id,
          lastMessagePreview: `Prepared study session for ${relatedExam.examDate}`,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'students', user.uid, 'skai_conversations', convId), newConv);
        setConversations((prev) => [{ id: convId, ...newConv }, ...prev]);
        setActiveConvId(convId);
      }
      setInput(
        `Help me build a focused revision plan and practice questions for my ${relatedExam.subjectName} exam "${relatedExam.title}" on ${relatedExam.examDate}${relatedExam.topics ? ` covering: ${relatedExam.topics}` : ''}.`
      );
      onClearRelatedExam?.();
    };
    void openExamConv();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [relatedExam?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const createConversation = async (title?: string): Promise<string | null> => {
    if (!user) return null;
    const convId = `conv_${Date.now()}`;
    const convData = {
      studentId: user.uid,
      title: (title || 'New Study Conversation').slice(0, 175),
      lastMessagePreview: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'students', user.uid, 'skai_conversations', convId), convData);
    setConversations((prev) => [{ id: convId, ...convData }, ...prev]);
    setActiveConvId(convId);
    setMessages([]);
    return convId;
  };

  const deleteConversation = async (convId: string) => {
    if (!user) return;
    try {
      const msgSnap = await getDocs(
        collection(db, 'students', user.uid, 'skai_conversations', convId, 'messages')
      );
      for (const m of msgSnap.docs) {
        await deleteDoc(m.ref);
      }
      await deleteDoc(doc(db, 'students', user.uid, 'skai_conversations', convId));
      const remaining = conversations.filter((c) => c.id !== convId);
      setConversations(remaining);
      if (activeConvId === convId) {
        setActiveConvId(remaining[0]?.id || null);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `students/${user.uid}/skai_conversations/${convId}`);
    }
  };

  const savePreferences = async (next: SkaiPreferences) => {
    if (!user) return;
    setPrefs(next);
    try {
      await setDoc(doc(db, 'students', user.uid, 'skai_preferences', 'default'), {
        studentId: user.uid,
        personality: next.personality,
        presentation: next.presentation,
        theme: next.theme,
        chatColor: next.chatColor || '#D4AF37',
        memoryEnabled: next.memoryEnabled,
        academicContextEnabled: next.academicContextEnabled,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `students/${user.uid}/skai_preferences/default`);
    }
  };

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newMemoryText.trim()) return;
    const memId = `mem_${Date.now()}`;
    const payload = {
      studentId: user.uid,
      memoryContent: newMemoryText.trim().slice(0, 990),
      category: 'Personal',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'students', user.uid, 'skai_memories', memId), payload);
    setMemories((prev) => [{ id: memId, ...payload }, ...prev]);
    setNewMemoryText('');
  };

  const handleUpdateMemory = async (memId: string) => {
    if (!user || !editingMemoryText.trim()) return;
    await updateDoc(doc(db, 'students', user.uid, 'skai_memories', memId), {
      memoryContent: editingMemoryText.trim().slice(0, 990),
      category: 'Personal',
      updatedAt: serverTimestamp(),
    });
    setMemories((prev) =>
      prev.map((m) => (m.id === memId ? { ...m, memoryContent: editingMemoryText.trim() } : m))
    );
    setEditingMemoryId(null);
  };

  const handleDeleteMemory = async (memId: string) => {
    if (!user) return;
    await deleteDoc(doc(db, 'students', user.uid, 'skai_memories', memId));
    setMemories((prev) => prev.filter((m) => m.id !== memId));
  };

  const handleFileSelect = (file: File | undefined) => {
    if (!file) return;
    if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMsg('Only PDF, JPG, PNG, or WebP lesson files are supported.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg('Attachment must be under 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAttachment({
        name: file.name,
        mimeType: file.type,
        base64Data: String(reader.result || ''),
      });
      setErrorMsg(null);
    };
    reader.readAsDataURL(file);
  };

  const toggleVoiceInput = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setErrorMsg('Voice input is not supported in this browser.');
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = language === 'fr' ? 'fr-FR' : language === 'ar' ? 'ar-MA' : 'en-US';
    recognition.interimResults = false;
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || sending) return;
    const text = input.trim();
    if (!text) return;

    setErrorMsg(null);
    setSending(true);
    let convId = activeConvId;
    try {
      if (!convId) {
        convId = await createConversation(text.slice(0, 48));
      }
      if (!convId) throw new Error('Could not initialize conversation.');

      const userMsgId = `msg_u_${Date.now()}`;
      const userMsgPayload: Record<string, unknown> = {
        studentId: user.uid,
        conversationId: convId,
        sender: 'USER',
        content: text.slice(0, 15000),
        createdAt: serverTimestamp(),
      };
      if (attachment) {
        userMsgPayload.attachmentName = attachment.name.slice(0, 190);
      }

      await setDoc(
        doc(db, 'students', user.uid, 'skai_conversations', convId, 'messages', userMsgId),
        userMsgPayload
      );

      const optimisticUserMsg: SkaiMessage = {
        id: userMsgId,
        studentId: user.uid,
        conversationId: convId,
        sender: 'USER',
        content: text,
        attachmentName: attachment?.name,
      };
      const nextHistory = [...messages, optimisticUserMsg];
      setMessages(nextHistory);
      setInput('');
      const pendingAttachment = attachment;
      setAttachment(null);

      const academicContext = prefs.academicContextEnabled
        ? {
            grades: grades.slice(0, 20).map((g) => ({
              subject: g.subjectName,
              grade: g.grade,
              max: g.maximumGrade,
              semester: g.semester,
              verified: g.isVerified,
            })),
            upcomingExams: exams.slice(0, 10).map((ex) => ({
              subject: ex.subjectName,
              title: ex.title,
              date: ex.examDate,
              topics: ex.topics,
            })),
            timetableCount: timetable.length,
            pendingHomework: homework.filter((h) => !h.completed).slice(0, 10),
          }
        : null;

      const activeConv = conversations.find((c) => c.id === convId);
      const linkedExam = activeConv?.relatedExamId
        ? exams.find((ex) => ex.id === activeConv.relatedExamId) || null
        : null;

      const res = await authFetch('/api/skai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: text,
          language,
          personality: prefs.personality,
          presentation: prefs.presentation,
          history: nextHistory.slice(-10).map((m) => ({ sender: m.sender, content: m.content })),
          memories: prefs.memoryEnabled ? memories.map((m) => m.memoryContent) : [],
          academicContext,
          relatedExam: linkedExam,
          attachment: pendingAttachment
            ? { mimeType: pendingAttachment.mimeType, base64Data: pendingAttachment.base64Data }
            : null,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'SKAI failed to respond.');
      }

      const skaiText = String(payload.reply || '').slice(0, 15900) || 'How can I assist you next?';
      const skaiMsgId = `msg_s_${Date.now()}`;
      await setDoc(
        doc(db, 'students', user.uid, 'skai_conversations', convId, 'messages', skaiMsgId),
        {
          studentId: user.uid,
          conversationId: convId,
          sender: 'SKAI',
          content: skaiText,
          createdAt: serverTimestamp(),
        }
      );

      await updateDoc(doc(db, 'students', user.uid, 'skai_conversations', convId), {
        title: (activeConv?.title === 'New Study Conversation' ? text.slice(0, 48) : activeConv?.title || text.slice(0, 48)),
        lastMessagePreview: skaiText.slice(0, 260),
        updatedAt: serverTimestamp(),
      });

      setMessages((prev) => [
        ...prev,
        {
          id: skaiMsgId,
          studentId: user.uid,
          conversationId: convId!,
          sender: 'SKAI',
          content: skaiText,
        },
      ]);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? { ...c, lastMessagePreview: skaiText.slice(0, 120) }
            : c
        )
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to reach SKAI.');
    } finally {
      setSending(false);
    }
  };

  const filteredConvs = useMemo(() => {
    const q = searchConv.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.lastMessagePreview || '').toLowerCase().includes(q)
    );
  }, [conversations, searchConv]);

  const activeTheme = CHAT_THEMES.find((th) => th.id === prefs.theme) || CHAT_THEMES[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-[calc(100vh-11rem)] min-h-[600px]">
      {/* Left: Conversations List */}
      <aside className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-[#1E3354] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-display text-lg font-bold text-[#D4AF37]">SKAI</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {prefs.presentation === 'BOY' ? 'Boy Persona' : 'Girl Persona'} · {prefs.personality}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void createConversation()}
              className="p-2 rounded-lg bg-[#D4AF37] text-[#071224] hover:opacity-90 cursor-pointer"
              title="New conversation"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchConv}
              onChange={(e) => setSearchConv(e.target.value)}
              placeholder="Search chats..."
              className="w-full ps-8 pe-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E3354] bg-transparent text-xs"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-[#1E3354]/60">
          {filteredConvs.length === 0 ? (
            <div className="p-5 text-center text-xs text-slate-500">
              Start a conversation with SKAI for lessons, summaries, or exam prep.
            </div>
          ) : (
            filteredConvs.map((c) => (
              <div
                key={c.id}
                className={`p-3.5 flex items-start justify-between gap-2 cursor-pointer transition-colors ${
                  activeConvId === c.id
                    ? 'bg-[#D4AF37]/10'
                    : 'hover:bg-slate-50 dark:hover:bg-[#122442]/50'
                }`}
                onClick={() => setActiveConvId(c.id)}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{c.title}</div>
                  {c.lastMessagePreview && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {c.lastMessagePreview}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void deleteConversation(c.id);
                  }}
                  className="text-slate-400 hover:text-rose-400 p-1 cursor-pointer shrink-0"
                  title="Delete conversation"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Center: WhatsApp-style Chat */}
      <section
        className={`${
          rightDrawer === 'none' ? 'lg:col-span-9' : 'lg:col-span-6'
        } rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] flex flex-col overflow-hidden`}
      >
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E3354] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              style={{ backgroundColor: activeTheme.bubbleBg, color: activeTheme.bubbleText }}
              className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0"
            >
              SK
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold flex items-center gap-2">
                <span>SKAI</span>
                <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400 truncate">
                  {t('skaiFullName')}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {prefs.academicContextEnabled ? 'Academic Context Connected' : 'Academic Context Paused'} ·{' '}
                {prefs.memoryEnabled ? `${memories.length} Memories` : t('skaiMemoryDisabled')}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenCreate && (
              <button
                type="button"
                onClick={() => onOpenCreate(input.trim() || undefined)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4AF37]/50 text-[#D4AF37] text-xs font-semibold hover:bg-[#D4AF37]/10 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>SKAI CREATE</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setRightDrawer((d) => (d === 'memory' ? 'none' : 'memory'))}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                rightDrawer === 'memory'
                  ? 'border-[#D4AF37] text-[#D4AF37]'
                  : 'border-slate-200 dark:border-[#1E3354]'
              }`}
            >
              <Brain className="w-3.5 h-3.5" />
              <span>{t('skaiMemories')}</span>
            </button>
            <button
              type="button"
              onClick={() => setRightDrawer((d) => (d === 'prefs' ? 'none' : 'prefs'))}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                rightDrawer === 'prefs'
                  ? 'border-[#D4AF37] text-[#D4AF37]'
                  : 'border-slate-200 dark:border-[#1E3354]'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>{t('skaiPersonalize')}</span>
            </button>
          </div>
        </div>

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/60 dark:bg-[#071224]/60">
          {messages.length === 0 && (
            <div className="max-w-lg mx-auto text-center py-12 space-y-3">
              <Sparkles className="w-8 h-8 text-[#D4AF37] mx-auto" />
              <div className="font-display text-2xl font-bold">{t('skaiTagline')}</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Ask SKAI to explain a Moroccan Baccalaureate lesson, upload a PDF or worksheet image, or prepare an upcoming exam.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {[
                  'Summarize derivatives and limits for 2BAC',
                  'Create a 5-question Physics quiz',
                  'Help me organize tonight’s homework',
                ].map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setInput(suggestion)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] text-xs hover:border-[#D4AF37] cursor-pointer"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.sender === 'USER' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                style={
                  m.sender === 'USER'
                    ? { backgroundColor: activeTheme.bubbleBg, color: activeTheme.bubbleText }
                    : undefined
                }
                className={`max-w-[82%] px-4 py-3 rounded-2xl text-sm whitespace-pre-wrap leading-relaxed shadow-sm ${
                  m.sender === 'USER'
                    ? 'rounded-ee-sm font-medium'
                    : 'bg-white dark:bg-[#122442] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-[#1E3354] rounded-es-sm'
                }`}
              >
                {m.attachmentName && (
                  <div className="text-[11px] opacity-80 mb-1.5 flex items-center gap-1">
                    <Paperclip className="w-3 h-3" />
                    <span>{m.attachmentName}</span>
                  </div>
                )}
                {m.content}
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex justify-start">
              <div className="px-4 py-2.5 rounded-2xl bg-white dark:bg-[#122442] border border-slate-200 dark:border-[#1E3354] text-xs text-slate-400">
                SKAI is thinking...
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {errorMsg && (
          <div className="px-5 py-2 bg-rose-500/10 border-t border-rose-500/30 text-xs text-rose-400 flex items-center justify-between">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(null)} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {attachment && (
          <div className="px-5 py-2 bg-[#D4AF37]/10 border-t border-[#D4AF37]/30 text-xs flex items-center justify-between">
            <span className="truncate">Attached: {attachment.name}</span>
            <button type="button" onClick={() => setAttachment(null)} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <form
          onSubmit={handleSendMessage}
          className="p-3.5 border-t border-slate-200 dark:border-[#1E3354] flex items-center gap-2"
        >
          <label className="p-2.5 rounded-xl border border-slate-200 dark:border-[#1E3354] hover:border-[#D4AF37] cursor-pointer text-slate-500">
            <Paperclip className="w-4 h-4" />
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              className="hidden"
              onChange={(e) => handleFileSelect(e.target.files?.[0])}
            />
          </label>
          <button
            type="button"
            onClick={toggleVoiceInput}
            className={`p-2.5 rounded-xl border cursor-pointer ${
              listening
                ? 'border-rose-500 text-rose-500 bg-rose-500/10'
                : 'border-slate-200 dark:border-[#1E3354] text-slate-500 hover:border-[#D4AF37]'
            }`}
            title="Voice input"
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('skaiPlaceholder')}
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#1E3354] bg-transparent text-sm"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            style={{ backgroundColor: activeTheme.bubbleBg, color: activeTheme.bubbleText }}
            className="px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </section>

      {/* Right Drawer: Personalization or Private AI Memory */}
      {rightDrawer !== 'none' && (
        <aside className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] p-4 overflow-y-auto space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1E3354] pb-3">
            <h3 className="font-semibold text-sm">
              {rightDrawer === 'prefs' ? t('skaiPersonalize') : t('skaiMemories')}
            </h3>
            <button
              type="button"
              onClick={() => setRightDrawer('none')}
              className="text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {rightDrawer === 'prefs' && (
            <div className="space-y-4 text-xs">
              <div>
                <div className="font-semibold mb-2">Presentation (Always named SKAI)</div>
                <div className="grid grid-cols-2 gap-2">
                  {(['GIRL', 'BOY'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => void savePreferences({ ...prefs, presentation: p })}
                      className={`py-2 rounded-lg border font-semibold cursor-pointer ${
                        prefs.presentation === p
                          ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]'
                          : 'border-slate-200 dark:border-[#1E3354]'
                      }`}
                    >
                      {p === 'BOY' ? t('genderBoy') : t('genderGirl')}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="font-semibold mb-2">Personality Style</div>
                <select
                  value={prefs.personality}
                  onChange={(e) => void savePreferences({ ...prefs, personality: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#071224]"
                >
                  {PERSONALITIES.map((per) => (
                    <option key={per} value={per}>
                      {per}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="font-semibold mb-2">Chat Accent Theme</div>
                <div className="grid grid-cols-2 gap-2">
                  {CHAT_THEMES.map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() =>
                        void savePreferences({ ...prefs, theme: th.id, chatColor: th.bubbleBg })
                      }
                      className={`px-2.5 py-2 rounded-lg border text-start flex items-center gap-2 cursor-pointer ${
                        prefs.theme === th.id
                          ? 'border-[#D4AF37]'
                          : 'border-slate-200 dark:border-[#1E3354]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: th.bubbleBg }}
                      />
                      <span className="truncate">{th.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between gap-2 pt-2 cursor-pointer">
                <span>Share Academic Context</span>
                <input
                  type="checkbox"
                  checked={prefs.academicContextEnabled}
                  onChange={(e) =>
                    void savePreferences({ ...prefs, academicContextEnabled: e.target.checked })
                  }
                  className="accent-[#D4AF37]"
                />
              </label>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span>Enable Private AI Memory</span>
                <input
                  type="checkbox"
                  checked={prefs.memoryEnabled}
                  onChange={(e) =>
                    void savePreferences({ ...prefs, memoryEnabled: e.target.checked })
                  }
                  className="accent-[#D4AF37]"
                />
              </label>
            </div>
          )}

          {rightDrawer === 'memory' && (
            <div className="space-y-4 text-xs">
              {!prefs.memoryEnabled && (
                <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-400">
                  {t('skaiMemoryDisabled')}
                </div>
              )}

              <form onSubmit={handleAddMemory} className="space-y-2">
                <textarea
                  rows={2}
                  value={newMemoryText}
                  onChange={(e) => setNewMemoryText(e.target.value)}
                  placeholder="Add a study preference or goal (e.g. 'I study best in the morning with visual diagrams')..."
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-[#1E3354] bg-transparent"
                />
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-[#D4AF37] text-[#071224] font-semibold cursor-pointer"
                >
                  Save Memory
                </button>
              </form>

              <div className="space-y-2.5">
                {memories.length === 0 ? (
                  <p className="text-slate-500">No private memories stored yet.</p>
                ) : (
                  memories.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-[#1E3354] space-y-2"
                    >
                      {editingMemoryId === m.id ? (
                        <div className="space-y-2">
                          <textarea
                            rows={2}
                            value={editingMemoryText}
                            onChange={(e) => setEditingMemoryText(e.target.value)}
                            className="w-full p-2 rounded border border-slate-300 dark:border-[#1E3354] bg-transparent"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => void handleUpdateMemory(m.id)}
                              className="p-1 text-emerald-500 cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingMemoryId(null)}
                              className="p-1 text-slate-400 cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="leading-relaxed">{m.memoryContent}</p>
                          <div className="flex justify-end gap-2 text-slate-400">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMemoryId(m.id);
                                setEditingMemoryText(m.memoryContent);
                              }}
                              className="hover:text-[#D4AF37] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteMemory(m.id)}
                              className="hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
};
