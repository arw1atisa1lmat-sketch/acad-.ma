import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  FileText,
  Hand,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Plus,
  Send,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import {
  collection,
  doc,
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
import { VirtualClassroom } from '../types/acade';

export const LiveClassroomView: React.FC = () => {
  const { user, profile, student, t, refreshUserData, accentColor } = useApp();

  const [classrooms, setClassrooms] = useState<VirtualClassroom[]>([]);
  const [activeRoom, setActiveRoom] = useState<VirtualClassroom | null>(null);
  const [pendingRoom, setPendingRoom] = useState<VirtualClassroom | null>(null);
  const [consentChecked, setConsentChecked] = useState(Boolean(profile?.consentRecording));

  // Staff classroom creation
  const isStaff =
    profile?.role === 'TEACHER' ||
    profile?.role === 'SCHOOL_ADMIN' ||
    profile?.role === 'SUPER_ADMIN' ||
    user?.email === 'arw1atisa1lmat@gmail.com';
  const [newTitle, setNewTitle] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newClassName, setNewClassName] = useState('');
  const [creating, setCreating] = useState(false);

  // WebRTC Media State
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const screenRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const [camOn, setCamOn] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  // Whiteboard Canvas
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [penColor, setPenColor] = useState('#D4AF37');

  // Local Classroom Chat & Lesson PDF/Image Presentation
  const [chatMessages, setChatMessages] = useState<Array<{ id: string; sender: string; text: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [slidePreviewUrl, setSlidePreviewUrl] = useState<string | null>(null);
  const [slideName, setSlideName] = useState<string | null>(null);

  const activeSchoolId = student?.schoolId || profile?.schoolId || '';

  const loadClassrooms = async () => {
    if (!user) return;
    try {
      const q =
        isStaff && (profile?.role === 'SUPER_ADMIN' || user.email === 'arw1atisa1lmat@gmail.com') && !activeSchoolId
          ? query(collection(db, 'virtual_classrooms'), limit(30))
          : activeSchoolId
          ? query(
              collection(db, 'virtual_classrooms'),
              where('schoolId', '==', activeSchoolId),
              limit(30)
            )
          : null;
      if (!q) {
        setClassrooms([]);
        return;
      }
      const snap = await getDocs(q);
      setClassrooms(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VirtualClassroom, 'id'>) }))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'virtual_classrooms');
    }
  };

  useEffect(() => {
    void loadClassrooms();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, activeSchoolId]);

  const stopAllMedia = () => {
    localStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    localStreamRef.current = null;
    screenStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    screenStreamRef.current = null;
    setCamOn(false);
    setMicOn(false);
    setScreenOn(false);
  };

  useEffect(() => {
    return () => stopAllMedia();
  }, []);

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile || !newTitle.trim() || !newSubject.trim()) return;
    const targetSchoolId = activeSchoolId || 'sch-casa-lyautey';
    setCreating(true);
    try {
      const id = `room_${Date.now()}`;
      const roomCode = `ACADE-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      await setDoc(doc(db, 'virtual_classrooms', id), {
        schoolId: targetSchoolId,
        teacherId: user.uid,
        teacherName: `${profile.firstName} ${profile.lastName}`,
        title: newTitle.trim().slice(0, 175),
        subjectName: newSubject.trim().slice(0, 115),
        className: (newClassName.trim() || 'All Classes').slice(0, 75),
        startsAt: new Date().toISOString().slice(0, 16),
        meetingProvider: 'ACADÉ.MA WebRTC',
        roomCode,
        recordingConsentRequired: true,
        isActive: true,
        createdAt: serverTimestamp(),
      });
      setNewTitle('');
      setNewSubject('');
      setNewClassName('');
      await loadClassrooms();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'virtual_classrooms');
    } finally {
      setCreating(false);
    }
  };

  const confirmJoinRoom = async () => {
    if (!user || !profile || !pendingRoom || !consentChecked) return;
    if (!profile.consentRecording) {
      await updateDoc(doc(db, 'profiles', user.uid), {
        consentRecording: true,
        updatedAt: serverTimestamp(),
      });
      await refreshUserData();
    }
    setActiveRoom(pendingRoom);
    setPendingRoom(null);
    setChatMessages([
      {
        id: 'sys_join',
        sender: 'Classroom System',
        text: `Joined ${pendingRoom.title} (${pendingRoom.roomCode}). Camera & microphone stay off until you enable them.`,
      },
    ]);
  };

  const toggleCameraMic = async (wantCam: boolean, wantMic: boolean) => {
    setMediaError(null);
    try {
      if (!wantCam && !wantMic) {
        localStreamRef.current?.getTracks().forEach((tr) => tr.stop());
        localStreamRef.current = null;
        if (videoRef.current) videoRef.current.srcObject = null;
        setCamOn(false);
        setMicOn(false);
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: wantCam,
        audio: wantMic,
      });
      localStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      localStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCamOn(wantCam);
      setMicOn(wantMic);
    } catch {
      setMediaError('Camera/Microphone access was denied or unavailable on this device.');
    }
  };

  const toggleScreenShare = async () => {
    setMediaError(null);
    if (screenOn) {
      screenStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      screenStreamRef.current = null;
      if (screenRef.current) screenRef.current.srcObject = null;
      setScreenOn(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenStreamRef.current = stream;
      if (screenRef.current) screenRef.current.srcObject = stream;
      stream.getVideoTracks()[0].onended = () => setScreenOn(false);
      setScreenOn(true);
    } catch {
      setMediaError('Screen sharing was cancelled or is unsupported in this iframe.');
    }
  };

  // Whiteboard drawing handlers
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.strokeStyle = penColor;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(
      ((e.clientX - rect.left) / rect.width) * canvas.width,
      ((e.clientY - rect.top) / rect.height) * canvas.height
    );
    drawingRef.current = true;
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(
      ((e.clientX - rect.left) / rect.width) * canvas.width,
      ((e.clientY - rect.top) / rect.height) * canvas.height
    );
    ctx.stroke();
  };

  const clearWhiteboard = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleSlideUpload = (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setSlidePreviewUrl(url);
    setSlideName(file.name);
  };

  if (activeRoom) {
    return (
      <div className="space-y-6">
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold text-[#D4AF37]">
              {activeRoom.subjectName} · {activeRoom.roomCode}
            </div>
            <h1 className="font-display text-2xl font-bold">{activeRoom.title}</h1>
            <div className="text-xs text-slate-500">Instructor: {activeRoom.teacherName}</div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void toggleCameraMic(!camOn, micOn)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                camOn ? 'border-emerald-500 text-emerald-500' : 'border-slate-300 dark:border-[#1E3354]'
              }`}
            >
              {camOn ? <Camera className="w-4 h-4" /> : <CameraOff className="w-4 h-4" />}
              <span>{camOn ? 'Camera On' : 'Camera Off'}</span>
            </button>
            <button
              type="button"
              onClick={() => void toggleCameraMic(camOn, !micOn)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                micOn ? 'border-emerald-500 text-emerald-500' : 'border-slate-300 dark:border-[#1E3354]'
              }`}
            >
              {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              <span>{micOn ? 'Mic On' : 'Mic Off'}</span>
            </button>
            <button
              type="button"
              onClick={() => void toggleScreenShare()}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                screenOn ? 'border-[#D4AF37] text-[#D4AF37]' : 'border-slate-300 dark:border-[#1E3354]'
              }`}
            >
              <MonitorUp className="w-4 h-4" />
              <span>{screenOn ? 'Stop Share' : 'Share Screen'}</span>
            </button>
            <button
              type="button"
              onClick={() => setHandRaised((h) => !h)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                handRaised ? 'border-amber-400 bg-amber-400/15 text-amber-400' : 'border-slate-300 dark:border-[#1E3354]'
              }`}
            >
              <Hand className="w-4 h-4" />
              <span>{handRaised ? 'Hand Raised' : 'Raise Hand'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopAllMedia();
                setActiveRoom(null);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" />
              <span>{t('leaveClassroom')}</span>
            </button>
          </div>
        </div>

        {mediaError && (
          <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs text-amber-400">
            {mediaError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Video / Whiteboard / Lesson Slides */}
          <div className="lg:col-span-8 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-[#1E3354] bg-[#071224] p-3 space-y-2">
                <div className="text-[11px] text-slate-400">
                  Local Video ({profile?.firstName} {handRaised ? '· Hand Raised' : ''})
                </div>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-48 object-cover rounded-xl bg-[#0B192E]"
                />
              </div>
              <div className="rounded-2xl border border-[#1E3354] bg-[#071224] p-3 space-y-2">
                <div className="text-[11px] text-slate-400">Screen Share Stage</div>
                <video
                  ref={screenRef}
                  autoPlay
                  playsInline
                  className="w-full h-48 object-contain rounded-xl bg-[#0B192E]"
                />
              </div>
            </div>

            {/* Interactive Digital Whiteboard */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold">Interactive Digital Whiteboard</span>
                <div className="flex items-center gap-2">
                  {['#D4AF37', '#38BDF8', '#10B981', '#F43F5E', '#FFFFFF'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setPenColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-5 h-5 rounded-full border cursor-pointer ${
                        penColor === c ? 'border-white ring-2 ring-[#D4AF37]' : 'border-slate-500'
                      }`}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={clearWhiteboard}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-[#1E3354] text-xs cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear</span>
                  </button>
                </div>
              </div>
              <canvas
                ref={canvasRef}
                width={800}
                height={300}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={() => {
                  drawingRef.current = false;
                }}
                onPointerLeave={() => {
                  drawingRef.current = false;
                }}
                className="w-full h-56 rounded-xl bg-[#071224] border border-[#1E3354] touch-none cursor-crosshair"
              />
            </div>

            {/* Lesson PDF / Slide Viewer */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#D4AF37]" />
                  <span>Lesson Presentation / Document Viewer</span>
                </span>
                <label className="px-3 py-1.5 rounded-lg border border-[#D4AF37]/50 text-xs font-semibold text-[#D4AF37] cursor-pointer">
                  Load PDF or Slide Image
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    className="hidden"
                    onChange={(e) => handleSlideUpload(e.target.files?.[0])}
                  />
                </label>
              </div>
              {slidePreviewUrl ? (
                slideName?.toLowerCase().endsWith('.pdf') ? (
                  <iframe src={slidePreviewUrl} title="Lesson PDF" className="w-full h-72 rounded-xl border border-[#1E3354]" />
                ) : (
                  <img src={slidePreviewUrl} alt={slideName || 'Slide'} className="max-h-72 rounded-xl mx-auto" />
                )
              ) : (
                <p className="text-xs text-slate-500">Upload a lesson PDF or slide image to display in class.</p>
              )}
            </div>
          </div>

          {/* Right: Roster & Chat */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-2">
              <div className="text-xs font-semibold flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#D4AF37]" />
                <span>Connected Participants</span>
              </div>
              <div className="text-xs py-1 flex items-center justify-between">
                <span>{activeRoom.teacherName} (Instructor)</span>
                <span className="text-[#D4AF37]">Host</span>
              </div>
              <div className="text-xs py-1 flex items-center justify-between">
                <span>
                  {profile?.firstName} {profile?.lastName} (You)
                </span>
                <span className="text-emerald-500">{handRaised ? 'Hand Raised' : 'Connected'}</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] flex flex-col h-96">
              <div className="text-xs font-semibold pb-2 border-b border-slate-200 dark:border-[#1E3354]">
                Classroom Chat
              </div>
              <div className="flex-1 overflow-y-auto py-3 space-y-2">
                {chatMessages.map((m) => (
                  <div key={m.id} className="text-xs">
                    <span className="font-semibold text-[#D4AF37]">{m.sender}: </span>
                    <span>{m.text}</span>
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!chatInput.trim()) return;
                  setChatMessages((prev) => [
                    ...prev,
                    {
                      id: `c_${Date.now()}`,
                      sender: `${profile?.firstName || 'Student'}`,
                      text: chatInput.trim(),
                    },
                  ]);
                  setChatInput('');
                }}
                className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-[#1E3354]"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Send message to class..."
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
                />
                <button
                  type="submit"
                  style={{ backgroundColor: accentColor }}
                  className="p-2 rounded-lg text-[#071224] cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E]">
        <h1 className="font-display text-3xl font-bold flex items-center gap-2.5">
          <Video className="w-7 h-7 text-[#D4AF37]" />
          <span>{t('liveTitle')}</span>
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          School-scoped virtual classrooms with WebRTC camera/audio, screen sharing, whiteboard, and attendance consent.
        </p>
      </div>

      {isStaff && (
        <form
          onSubmit={handleCreateClassroom}
          className="p-5 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-[11px] font-medium mb-1">Session Title</label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Live Revision: Complex Numbers"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium mb-1">Subject</label>
            <input
              type="text"
              required
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="Mathematics"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium mb-1">Class Section</label>
            <input
              type="text"
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              placeholder="2BAC-SM-A"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            style={{ backgroundColor: accentColor }}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold text-[#071224] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{creating ? 'Creating...' : 'Create Classroom'}</span>
          </button>
        </form>
      )}

      {classrooms.length === 0 ? (
        <div className="p-10 rounded-2xl border border-dashed border-slate-300 dark:border-[#1E3354] text-center text-xs text-slate-500">
          No live classrooms have been scheduled for your school yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {classrooms.map((room) => (
            <div
              key={room.id}
              className="p-5 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-3"
            >
              <div className="text-[11px] font-semibold text-[#D4AF37]">
                {room.subjectName} · {room.roomCode}
              </div>
              <h3 className="font-semibold text-base">{room.title}</h3>
              <div className="text-xs text-slate-500">
                Instructor: {room.teacherName} {room.className ? `· ${room.className}` : ''}
              </div>
              <button
                type="button"
                onClick={() => setPendingRoom(room)}
                style={{ backgroundColor: accentColor }}
                className="w-full py-2.5 rounded-lg text-xs font-bold text-[#071224] hover:opacity-90 cursor-pointer"
              >
                {t('joinClassroom')}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Mandatory Consent Modal */}
      {pendingRoom && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="max-w-md w-full p-6 rounded-2xl border border-[#1E3354] bg-[#0B192E] text-white space-y-4">
            <h3 className="font-display text-2xl font-bold">Classroom Entry Consent</h3>
            <p className="text-xs text-slate-300">
              You are joining <strong>{pendingRoom.title}</strong> ({pendingRoom.subjectName}).
            </p>
            <label className="flex items-start gap-3 p-3.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/5 cursor-pointer">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 accent-[#D4AF37]"
              />
              <span className="text-xs leading-relaxed">{t('consentRecordingLabel')}</span>
            </label>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPendingRoom(null)}
                className="px-4 py-2 rounded-lg border border-[#1E3354] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!consentChecked}
                onClick={() => void confirmJoinRoom()}
                className="px-5 py-2 rounded-lg bg-[#D4AF37] text-[#071224] text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Enter Classroom
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
