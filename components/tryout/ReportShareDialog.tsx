"use client";

import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import { Download, LoaderCircle, Share2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/shadcn/dialog';
import { useLogoConfig, type AttemptWithTryout } from '@/hooks/useTryoutQueries';
import { buildReportShareData, reportShareWebsite, REPORT_SHARE_FORMATS, type ReportShareData, type ReportShareFormat } from '@/lib/reportShare';
import animatedBorder from '@/components/packages/PackageCard.module.css';
import styles from './ReportShareDialog.module.css';

const action = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50';

interface GeneratedImage {
  data: ReportShareData;
  format: ReportShareFormat;
  url: string;
  file: File;
}

function publicWebsiteOrigin(): string {
  try { return reportShareWebsite(process.env.NEXT_PUBLIC_APP_URL || window.location.origin).origin; }
  catch { return window.location.origin; }
}

function ReportShareContent({ attempt, tryout }: AttemptWithTryout) {
  const branding = useLogoConfig();
  const format: ReportShareFormat = 'story';
  const [generated, setGenerated] = useState<GeneratedImage | null>(null);
  const [failure, setFailure] = useState<{ data: ReportShareData; format: ReportShareFormat; message: string } | null>(null);
  const [retry, setRetry] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [message, setMessage] = useState('');
  const data = useMemo(() => buildReportShareData({ attempt, tryout }, branding.data ?? {}, publicWebsiteOrigin()), [attempt, tryout, branding.data]);
  const ready = generated?.data === data && generated.format === format ? generated : null;
  const error = failure?.data === data && failure.format === format ? failure.message : '';
  const size = REPORT_SHARE_FORMATS[format];

  useEffect(() => {
    if (branding.isPending) return;
    let disposed = false;
    let url: string | undefined;
    import('@/lib/reportShareImage').then(({ generateReportShareImage }) => generateReportShareImage(data, format)).then((blob) => {
      if (disposed) return;
      url = URL.createObjectURL(blob);
      const filename = data.filename.replace('.png', `-${format}.png`);
      setGenerated({ data, format, url, file: new File([blob], filename, { type: 'image/png' }) });
      setFailure(null);
    }).catch(() => {
      if (!disposed) setFailure({ data, format, message: 'Gambar belum berhasil dibuat. Coba lagi.' });
    });
    return () => { disposed = true; if (url) URL.revokeObjectURL(url); };
  }, [data, format, branding.isPending, retry]);

  function download() {
    if (!ready) return;
    const anchor = document.createElement('a');
    anchor.href = ready.url;
    anchor.download = ready.file.name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setMessage('Gambar diunduh. Kamu bisa mengunggahnya ke Story Instagram atau Status WhatsApp.');
  }

  async function share() {
    if (!ready) return;
    setMessage('');
    try {
      if (!navigator.share || !navigator.canShare?.({ files: [ready.file] })) {
        setMessage('Browser ini belum mendukung berbagi gambar langsung. Unduh PNG, lalu unggah ke aplikasi pilihanmu.');
        return;
      }
      setSharing(true);
      // The file is prepared before this click so native share retains user activation.
      await navigator.share({ files: [ready.file], title: `Hasil ${data.title}` });
    } catch (error) {
      if (!(error && typeof error === 'object' && 'name' in error && error.name === 'AbortError')) setMessage('Gambar belum bisa dibagikan langsung. Gunakan Unduh PNG sebagai alternatif.');
    } finally { setSharing(false); }
  }

  return <div className="flex min-h-0 flex-col gap-4">
    <div className="flex min-h-48 items-center justify-center rounded-2xl bg-slate-100 p-3" aria-busy={!ready && !error}>
      {ready ? <Image src={ready.url} alt={`Kartu hasil ${data.title}, skor ${data.score}`} width={size.width} height={size.height} unoptimized className="max-h-[52dvh] w-auto max-w-full rounded-lg object-contain" /> : error ? <div className="p-4 text-center"><p role="alert" className="text-sm text-red-700">{error}</p><button type="button" onClick={() => { setFailure(null); setRetry((value) => value + 1); }} className={`${action} mt-3 bg-brand text-white`}>Coba lagi</button></div> : <p role="status" className="flex items-center gap-2 text-sm text-slate-600"><LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />Membuat gambar hasil...</p>}
    </div>
    <div className="min-w-0 space-y-4">
      <div className="grid gap-2 sm:grid-cols-2">
        <button type="button" disabled={!ready || sharing} onClick={() => void share()} className={`${action} bg-brand text-white hover:bg-brand-dark`}><Share2 aria-hidden="true" className="size-4" />{sharing ? 'Membuka menu berbagi...' : 'Bagikan gambar'}</button>
        <button type="button" disabled={!ready || sharing} onClick={download} className={`${action} bg-slate-100 text-slate-700 hover:bg-slate-200`}><Download aria-hidden="true" className="size-4" />Unduh PNG</button>
      </div>
      {message && <p role="status" className="rounded-xl bg-blue-50 p-3 text-xs leading-relaxed text-brand">{message}</p>}
    </div>
  </div>;
}

export default function ReportShareDialog(props: AttemptWithTryout) {
  const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger className={`${action} ${animatedBorder.trialCard} ${styles.shareTrigger} bg-brand/5 text-brand hover:bg-brand/10`}><Share2 aria-hidden="true" className="size-4" />Bagikan Hasil</DialogTrigger>
    {open && <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col overflow-y-auto rounded-2xl border-0 bg-white shadow-none ring-0 sm:max-w-md" overlayClassName="bg-black/40 supports-backdrop-filter:backdrop-blur-none">
      <DialogHeader className="pr-8"><DialogTitle>Bagikan hasil tryout</DialogTitle><DialogDescription>Rayakan progresmu dan ajak teman ikut latihan. Gambar berisi ringkasan hasil, tanpa nama atau email.</DialogDescription></DialogHeader>
      <ReportShareContent {...props} />
    </DialogContent>}
  </Dialog>;
}
