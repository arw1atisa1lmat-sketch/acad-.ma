import React, { useEffect, useState } from 'react';
import {
  Download,
  Film,
  Image as ImageIcon,
  RefreshCw,
  Star,
  Trash2,
  Upload,
  Wand2,
  AlertCircle,
  Edit3,
  Check,
} from 'lucide-react';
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
import { GeneratedMediaItem } from '../types/acade';

const IMAGE_STYLES = [
  'Educational illustration',
  'Realistic',
  'Anime',
  'Cartoon',
  '3D Render',
  'Cinematic',
  'Watercolor',
  'Posters',
  'Infographics',
  'Diagrams',
];

const VIDEO_STYLES = [
  'Animated lesson',
  'Science explanation',
  'Historical reenactment',
  'Storytelling visual',
  '3D educational motion',
];

async function compressDataUrlIfNeeded(dataUrl: string, maxChars = 780000): Promise<string | undefined> {
  if (dataUrl.length <= maxChars) return dataUrl;
  if (!dataUrl.startsWith('data:image/')) return undefined;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxDim = 960;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(undefined);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const compressed = canvas.toDataURL('image/jpeg', 0.82);
      resolve(compressed.length <= maxChars ? compressed : undefined);
    };
    img.onerror = () => resolve(undefined);
    img.src = dataUrl;
  });
}

export const SkaiCreateStudio: React.FC<{
  initialPrompt?: string;
  onClearInitialPrompt?: () => void;
}> = ({ initialPrompt, onClearInitialPrompt }) => {
  const { user, student, t, authFetch, accentColor } = useApp();

  const [mode, setMode] = useState<'IMAGE' | 'VIDEO'>('IMAGE');
  const [prompt, setPrompt] = useState(initialPrompt || '');
  const [style, setStyle] = useState(IMAGE_STYLES[0]);
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [referenceImage, setReferenceImage] = useState<{
    name: string;
    mimeType: string;
    data: string;
  } | null>(null);

  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeOutput, setActiveOutput] = useState<{
    mediaType: 'IMAGE' | 'VIDEO';
    url: string;
    title: string;
  } | null>(null);

  const [library, setLibrary] = useState<GeneratedMediaItem[]>([]);
  const [sessionUrls, setSessionUrls] = useState<Record<string, string>>({});
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  useEffect(() => {
    if (initialPrompt) {
      setPrompt(initialPrompt);
      onClearInitialPrompt?.();
    }
  }, [initialPrompt, onClearInitialPrompt]);

  useEffect(() => {
    setStyle(mode === 'IMAGE' ? IMAGE_STYLES[0] : VIDEO_STYLES[0]);
    setAspectRatio(mode === 'IMAGE' ? '1:1' : '16:9');
  }, [mode]);

  useEffect(() => {
    if (!user || student?.verification !== 'VERIFIED') return;
    const loadLibrary = async () => {
      try {
        const snap = await getDocs(
          query(collection(db, 'students', user.uid, 'generated_media'), orderBy('createdAt', 'desc'), limit(40))
        );
        setLibrary(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GeneratedMediaItem, 'id'>) }))
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, `students/${user.uid}/generated_media`);
      }
    };
    void loadLibrary();
  }, [user, student?.verification]);

  const handleReferenceUpload = (file: File | undefined) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMsg('Reference image must be JPG, PNG, or WebP.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setReferenceImage({
        name: file.name,
        mimeType: file.type,
        data: String(reader.result || ''),
      });
      setErrorMsg(null);
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !prompt.trim() || generating) return;
    setErrorMsg(null);
    setGenerating(true);
    try {
      const endpoint = mode === 'IMAGE' ? '/api/skai-create/image' : '/api/skai-create/video';
      const res = await authFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          prompt: prompt.trim(),
          style,
          aspectRatio,
          referenceImage: referenceImage
            ? { mimeType: referenceImage.mimeType, data: referenceImage.data }
            : undefined,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.details || payload.error || 'Generation failed.');
      }

      const rawUrl = mode === 'IMAGE' ? payload.imageUrl : payload.videoUrl;
      const title = prompt.trim().slice(0, 64);
      setActiveOutput({ mediaType: mode, url: rawUrl, title });

      const mediaId = `media_${Date.now()}`;
      const storableDataUrl = mode === 'IMAGE' ? await compressDataUrlIfNeeded(rawUrl) : undefined;
      const docPayload: Record<string, unknown> = {
        studentId: user.uid,
        title,
        mediaType: mode,
        style,
        prompt: prompt.trim().slice(0, 1950),
        favorite: false,
        generationStatus: 'COMPLETED',
        createdAt: serverTimestamp(),
      };
      if (storableDataUrl) {
        docPayload.dataUrl = storableDataUrl;
      }

      await setDoc(doc(db, 'students', user.uid, 'generated_media', mediaId), docPayload);
      setSessionUrls((prev) => ({ ...prev, [mediaId]: rawUrl }));
      setLibrary((prev) => [
        {
          id: mediaId,
          studentId: user.uid,
          title,
          mediaType: mode,
          style,
          prompt: prompt.trim(),
          dataUrl: storableDataUrl,
          favorite: false,
          generationStatus: 'COMPLETED',
        },
        ...prev,
      ]);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to generate media.');
    } finally {
      setGenerating(false);
    }
  };

  const toggleFavorite = async (item: GeneratedMediaItem) => {
    if (!user) return;
    const nextFav = !item.favorite;
    await updateDoc(doc(db, 'students', user.uid, 'generated_media', item.id), {
      favorite: nextFav,
    });
    setLibrary((prev) => prev.map((m) => (m.id === item.id ? { ...m, favorite: nextFav } : m)));
  };

  const handleRename = async (itemId: string) => {
    if (!user || !renameText.trim()) return;
    await updateDoc(doc(db, 'students', user.uid, 'generated_media', itemId), {
      title: renameText.trim().slice(0, 175),
    });
    setLibrary((prev) =>
      prev.map((m) => (m.id === itemId ? { ...m, title: renameText.trim() } : m))
    );
    setRenamingId(null);
  };

  const handleDelete = async (itemId: string) => {
    if (!user) return;
    await deleteDoc(doc(db, 'students', user.uid, 'generated_media', itemId));
    setLibrary((prev) => prev.filter((m) => m.id !== itemId));
  };

  return (
    <div className="space-y-8">
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold flex items-center gap-2.5">
            <Wand2 className="w-7 h-7 text-[#D4AF37]" />
            <span>{t('skaiCreateTitle')}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t('skaiCreateSubtitle')}</p>
        </div>

        <div className="flex items-center gap-2 p-1 rounded-xl bg-slate-100 dark:bg-[#071224]">
          <button
            type="button"
            onClick={() => setMode('IMAGE')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              mode === 'IMAGE'
                ? 'bg-[#0B192E] text-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#071224]'
                : 'text-slate-500'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>Image Studio</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('VIDEO')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              mode === 'VIDEO'
                ? 'bg-[#0B192E] text-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#071224]'
                : 'text-slate-500'
            }`}
          >
            <Film className="w-4 h-4" />
            <span>Video Studio</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls */}
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-5 p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold mb-1.5">Creative Prompt</label>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                mode === 'IMAGE'
                  ? 'e.g. Labeled scientific diagram of a plant cell showing chloroplasts, mitochondria, and nucleus'
                  : 'e.g. 6-second animated lesson showing planetary orbits around the sun with clean trajectories'
              }
              className="w-full p-3 rounded-xl border border-slate-300 dark:border-[#1E3354] bg-transparent text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1.5">Visual Style</label>
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-white dark:bg-[#071224] text-xs"
              >
                {(mode === 'IMAGE' ? IMAGE_STYLES : VIDEO_STYLES).map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Aspect Ratio</label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-white dark:bg-[#071224] text-xs"
              >
                {(mode === 'IMAGE' ? ['1:1', '4:3', '3:4', '16:9', '9:16'] : ['16:9', '9:16']).map(
                  (ar) => (
                    <option key={ar} value={ar}>
                      {ar}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-dashed border-slate-300 dark:border-[#1E3354] flex items-center justify-between gap-3">
            <div className="text-xs min-w-0">
              <div className="font-semibold">Reference Image (Optional)</div>
              <div className="text-[11px] text-slate-500 truncate">
                {referenceImage ? referenceImage.name : 'Edit, transform, or animate from an image'}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {referenceImage && (
                <button
                  type="button"
                  onClick={() => setReferenceImage(null)}
                  className="text-xs text-rose-400 cursor-pointer"
                >
                  Clear
                </button>
              )}
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4AF37]/50 text-xs font-semibold text-[#D4AF37] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  className="hidden"
                  onChange={(e) => handleReferenceUpload(e.target.files?.[0])}
                />
              </label>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs text-amber-400 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={generating || prompt.trim().length < 3}
            style={{ backgroundColor: accentColor }}
            className="w-full py-3 rounded-xl text-xs font-bold text-[#071224] hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {generating
              ? 'Generating...'
              : mode === 'IMAGE'
              ? t('generateImage')
              : t('generateVideo')}
          </button>
        </form>

        {/* Active Preview */}
        <div className="lg:col-span-7 p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] flex flex-col items-center justify-center min-h-[360px]">
          {activeOutput ? (
            <div className="w-full space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold truncate">{activeOutput.title}</div>
                <a
                  href={activeOutput.url}
                  download={`skai-create-${Date.now()}.${activeOutput.mediaType === 'IMAGE' ? 'png' : 'mp4'}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4AF37]/50 text-xs font-semibold text-[#D4AF37]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
              </div>
              {activeOutput.mediaType === 'IMAGE' ? (
                <img
                  src={activeOutput.url}
                  alt={activeOutput.title}
                  className="w-full max-h-[420px] object-contain rounded-xl border border-slate-200 dark:border-[#1E3354]"
                />
              ) : (
                <video
                  src={activeOutput.url}
                  controls
                  className="w-full max-h-[420px] rounded-xl border border-slate-200 dark:border-[#1E3354]"
                />
              )}
            </div>
          ) : (
            <div className="text-center space-y-2 max-w-sm">
              <Wand2 className="w-8 h-8 text-[#D4AF37] mx-auto opacity-75" />
              <div className="text-sm font-semibold">Studio Canvas Ready</div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Enter an educational prompt on the left to generate diagrams, illustrations, or animated explanations.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Private Creative Library */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-4">
        <h2 className="font-semibold text-base">Private Creative Library ({library.length})</h2>
        {library.length === 0 ? (
          <p className="text-xs text-slate-500">No saved creations yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {library.map((item) => {
              const displayUrl = sessionUrls[item.id] || item.dataUrl;
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#1E3354] space-y-3"
                >
                  {displayUrl ? (
                    item.mediaType === 'IMAGE' ? (
                      <img
                        src={displayUrl}
                        alt={item.title}
                        className="w-full h-40 object-cover rounded-lg"
                      />
                    ) : (
                      <video src={displayUrl} controls className="w-full h-40 rounded-lg" />
                    )
                  ) : (
                    <div className="w-full h-40 rounded-lg bg-slate-100 dark:bg-[#071224] flex items-center justify-center text-xs text-slate-500">
                      {item.mediaType} · {item.style}
                    </div>
                  )}

                  {renamingId === item.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        className="flex-1 px-2 py-1 rounded border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleRename(item.id)}
                        className="text-emerald-500 cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div>
                      <div className="text-xs font-semibold truncate">{item.title}</div>
                      <div className="text-[11px] text-slate-500 truncate">{item.style}</div>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1 text-slate-400">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void toggleFavorite(item)}
                        className={`cursor-pointer ${item.favorite ? 'text-[#D4AF37]' : 'hover:text-[#D4AF37]'}`}
                        title="Favorite"
                      >
                        <Star className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(item.id);
                          setRenameText(item.title);
                        }}
                        className="hover:text-[#D4AF37] cursor-pointer"
                        title="Rename"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode(item.mediaType);
                          setPrompt(item.prompt);
                        }}
                        className="hover:text-[#D4AF37] cursor-pointer"
                        title="Regenerate from prompt"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      {displayUrl && (
                        <a
                          href={displayUrl}
                          download={`${item.title.replace(/[^a-z0-9]/gi, '_')}.${item.mediaType === 'IMAGE' ? 'png' : 'mp4'}`}
                          className="hover:text-[#D4AF37]"
                          title="Download"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item.id)}
                      className="hover:text-rose-400 cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
