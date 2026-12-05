import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, ShieldCheck } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export const DigitalStudentId: React.FC = () => {
  const { user, profile, student, t } = useApp();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [cardAccent, setCardAccent] = useState<'navy-gold' | 'emerald-gold' | 'burgundy-gold'>('navy-gold');

  const acadeId = user ? `ACD-${user.uid.slice(0, 8).toUpperCase()}` : 'ACD-UNVERIFIED';

  useEffect(() => {
    if (!student || student.verification !== 'VERIFIED') return;
    const payload = JSON.stringify({
      platform: 'ACADÉ.MA',
      acadeId,
      name: `${student.firstName} ${student.lastName}`,
      school: student.schoolName,
      city: student.city,
      year: student.academicYear,
      verified: true,
    });
    QRCode.toDataURL(payload, { width: 160, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [student, acadeId]);

  if (!student || student.verification !== 'VERIFIED') {
    return (
      <div className="p-8 rounded-2xl border border-amber-500/40 bg-amber-500/10 text-sm">
        {t('awaitingSchoolVerification')}
      </div>
    );
  }

  const bgGradient =
    cardAccent === 'emerald-gold'
      ? 'from-[#06281E] to-[#0B3D2E]'
      : cardAccent === 'burgundy-gold'
      ? 'from-[#3B0A18] to-[#591125]'
      : 'from-[#071224] to-[#122442]';

  const initials = `${student.firstName.charAt(0)}${student.lastName.charAt(0)}`.toUpperCase();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <h1 className="font-display text-3xl font-bold">{t('digitalIdTitle')}</h1>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200 dark:bg-[#0B192E]">
            {(
              [
                { id: 'navy-gold' as const, label: 'Navy & Gold' },
                { id: 'emerald-gold' as const, label: 'Emerald' },
                { id: 'burgundy-gold' as const, label: 'Burgundy' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCardAccent(opt.id)}
                className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                  cardAccent === opt.id ? 'bg-[#D4AF37] text-[#071224]' : 'text-slate-500'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D4AF37] text-[#071224] text-xs font-bold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>{t('downloadPdf')}</span>
          </button>
        </div>
      </div>

      <div
        className={`max-w-xl rounded-2xl bg-gradient-to-br ${bgGradient} text-white border border-[#D4AF37]/50 p-7 space-y-6 shadow-xl`}
      >
        <div className="flex items-center justify-between border-b border-[#D4AF37]/30 pb-4">
          <div>
            <div className="font-display text-2xl font-bold text-[#D4AF37]">ACADÉ.MA</div>
            <div className="text-[11px] text-slate-300">Digital Student Identity Card</div>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
            <ShieldCheck className="w-4 h-4" />
            <span>{t('statusVERIFIED')}</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            {profile?.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={`${student.firstName} ${student.lastName}`}
                referrerPolicy="no-referrer"
                className="w-20 h-20 rounded-xl object-cover border-2 border-[#D4AF37]"
              />
            ) : (
              <div className="w-20 h-20 rounded-xl bg-[#071224] border-2 border-[#D4AF37] flex items-center justify-center font-display text-2xl font-bold text-[#D4AF37]">
                {initials}
              </div>
            )}
            <div className="space-y-1">
              <div className="text-lg font-bold">
                {student.firstName} {student.lastName}
              </div>
              <div className="text-xs text-[#D4AF37] font-mono-tabular">
                ID: {acadeId}
              </div>
              <div className="text-xs text-slate-300 font-mono-tabular">
                Massar: {student.massarCodeMasked || 'Verified'}
              </div>
            </div>
          </div>

          {qrDataUrl && (
            <div className="p-2 rounded-xl bg-white shrink-0">
              <img src={qrDataUrl} alt="Student Verification QR" className="w-24 h-24" />
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[#D4AF37]/30 text-xs">
          <div>
            <div className="text-slate-400">Institution</div>
            <div className="font-semibold">{student.schoolName}</div>
          </div>
          <div>
            <div className="text-slate-400">Location</div>
            <div className="font-semibold">{student.city}, {student.region}</div>
          </div>
          <div>
            <div className="text-slate-400">Level & Class</div>
            <div className="font-semibold">{student.educationalLevel} · {student.className}</div>
          </div>
          <div>
            <div className="text-slate-400">Academic Year</div>
            <div className="font-semibold font-mono-tabular">{student.academicYear}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
