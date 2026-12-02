'use client';

import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { Textarea } from '@/components/shadcn/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/shadcn/dialog';
import { useCreatePackage, useUpdatePackage } from '@/hooks/useTryoutQueries';
import { ACCESS_DURATION_OPTIONS, accessDurationLabel } from '@/lib/packageAccess';
import { parsePackageGroupLinks } from '@/lib/packageGroups';
import { usePackageGroups } from '@/hooks/usePackageGroups';
import type { Package } from '@/lib/types';
import PackageSelect from './PackageSelect';

function localDatetime(iso: string | null | undefined) {
  if (!iso) return '';
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const fieldClass = 'mt-2 h-11 rounded-xl border-0 bg-slate-100 shadow-none';
const labelClass = 'block text-sm font-medium text-slate-700';

export default function PackageForm({ pkg, onClose }: { pkg?: Package; onClose: () => void }) {
  const createPackage = useCreatePackage();
  const updatePackage = useUpdatePackage();
  const groups = usePackageGroups(pkg?.id);
  const [telegramDraft, setTelegramDraft] = useState<string>();
  const [whatsappDraft, setWhatsappDraft] = useState<string>();
  const telegramGroupUrl = telegramDraft ?? groups.data?.telegramGroupUrl ?? pkg?.telegramGroupUrl ?? '';
  const whatsappGroupUrl = whatsappDraft ?? groups.data?.whatsappGroupUrl ?? pkg?.whatsappGroupUrl ?? '';
  const [name, setName] = useState(pkg?.name ?? '');
  const [description, setDescription] = useState(pkg?.description ?? '');
  const [price, setPrice] = useState(String(pkg?.price ?? 0));
  const [benefits, setBenefits] = useState(pkg?.benefits ?? []);
  const [isTrial, setIsTrial] = useState(Boolean(pkg?.isTrial));
  const [includesVideo, setIncludesVideo] = useState(Boolean(pkg?.includesVideoPembelajaran));
  const [duration, setDuration] = useState(pkg?.accessDurationMonths ?? 1);
  const [startDate, setStartDate] = useState(localDatetime(pkg?.startDate));
  const [endDate, setEndDate] = useState(localDatetime(pkg?.endDate));
  const [validation, setValidation] = useState('');
  const pending = createPackage.isPending || updatePackage.isPending;
  const error = createPackage.error || updatePackage.error;

  function moveBenefit(index: number, direction: number) {
    setBenefits((current) => {
      const next = [...current];
      [next[index], next[index + direction]] = [next[index + direction], next[index]];
      return next;
    });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (pkg && (groups.isPending || groups.isError)) return;
    const groupLinks = parsePackageGroupLinks({ telegramGroupUrl, whatsappGroupUrl });
    if ('error' in groupLinks) { setValidation(groupLinks.error); return; }
    if (!name.trim()) { setValidation('Nama paket wajib diisi.'); return; }
    if (!Number.isSafeInteger(Number(price)) || Number(price) < 0) { setValidation('Harga harus berupa bilangan bulat minimal 0.'); return; }
    if (startDate && endDate && new Date(startDate) >= new Date(endDate)) {
      setValidation('Tanggal selesai harus setelah tanggal mulai.'); return;
    }
    setValidation('');
    const data = {
      name: name.trim(), description: description.trim(), price: Number(price),
      ...groupLinks.links,
      benefits: benefits.map((benefit) => benefit.trim()).filter(Boolean),
      isTrial, includesVideoPembelajaran: includesVideo, accessDurationMonths: duration,
      startDate: startDate ? new Date(startDate).toISOString() : null,
      endDate: endDate ? new Date(endDate).toISOString() : null,
    };
    const options = { onSuccess: () => { toast.success(pkg ? 'Paket berhasil diperbarui' : 'Paket berhasil ditambahkan'); onClose(); } };
    if (pkg) updatePackage.mutate({ id: pkg.id, ...data }, options);
    else createPackage.mutate(data, options);
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <DialogContent overlayClassName="bg-black/40 backdrop-blur-none supports-backdrop-filter:backdrop-blur-none" className="max-h-[90dvh] overflow-y-auto rounded-2xl ring-0 sm:max-w-2xl" showCloseButton={!pending}>
        <DialogHeader>
          <DialogTitle>{pkg ? 'Edit Paket' : 'Tambah Paket'}</DialogTitle>
          <DialogDescription>Atur informasi, harga, dan akses belajar dalam paket.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-6">
          <fieldset disabled={pending} className="min-w-0 space-y-5 disabled:opacity-60">
            <label className={labelClass}>Nama paket<Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Paket Persiapan ASN" className={fieldClass} /></label>
            <label className={labelClass}>Deskripsi<Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Jelaskan isi dan keunggulan paket" className="mt-2 min-h-24 rounded-xl border-0 bg-slate-100 shadow-none" /></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>Harga (Rp)<Input type="number" required min={0} step={1} value={price} onChange={(e) => setPrice(e.target.value)} className={fieldClass} /></label>
              <div className={labelClass}><p className="mb-2">Durasi akses</p><PackageSelect label="Durasi akses" value={String(duration)} onChange={(value) => setDuration(Number(value))} options={[
                ...(!ACCESS_DURATION_OPTIONS.some((option) => option.months === duration) ? [{ value: String(duration), label: accessDurationLabel(duration) }] : []),
                ...ACCESS_DURATION_OPTIONS.map((option) => ({ value: String(option.months), label: option.label })),
              ]} /><p className="mt-2 text-xs font-normal text-slate-500">Dihitung sejak pembayaran diverifikasi.</p></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-amber-50 p-4 text-sm"><input type="checkbox" checked={isTrial} onChange={(e) => setIsTrial(e.target.checked)} className="mt-0.5 size-4 accent-brand" /><span><span className="block font-medium">Paket trial</span><span className="mt-1 block text-xs text-slate-500">Akses percobaan untuk peserta.</span></span></label>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-blue-50 p-4 text-sm"><input type="checkbox" checked={includesVideo} onChange={(e) => setIncludesVideo(e.target.checked)} className="mt-0.5 size-4 accent-brand" /><span><span className="block font-medium">Video Pembelajaran</span><span className="mt-1 block text-xs text-slate-500">Sertakan akses katalog video belajar.</span></span></label>
            </div>
            <fieldset className="space-y-3">
              <legend className="mb-2 text-sm font-semibold text-slate-800">Grup peserta</legend>
              <p className="text-xs leading-relaxed text-slate-500">Opsional. Link hanya tersedia bagi peserta dengan akses paket aktif setelah pembelian atau enroll.</p>
              {pkg && groups.isPending && <p role="status" className="text-sm text-slate-500">Memuat link grup...</p>}
              {pkg && groups.isError && <p role="alert" className="text-sm text-red-700">Link grup gagal dimuat. <button type="button" className="underline" onClick={() => void groups.refetch()}>Coba lagi</button></p>}
              <label className={labelClass}>Link grup Telegram<Input type="url" maxLength={2048} value={telegramGroupUrl} onChange={(event) => setTelegramDraft(event.target.value)} placeholder="https://t.me/+..." disabled={!!pkg && (groups.isPending || groups.isError)} className={fieldClass} /></label>
              <label className={labelClass}>Link grup WhatsApp<Input type="url" maxLength={2048} value={whatsappGroupUrl} onChange={(event) => setWhatsappDraft(event.target.value)} placeholder="https://chat.whatsapp.com/..." disabled={!!pkg && (groups.isPending || groups.isError)} className={fieldClass} /></label>
            </fieldset>
            <fieldset className="space-y-3">
              <legend className="mb-2 text-sm font-semibold text-slate-800">Benefit paket</legend>
              <p className="text-xs text-slate-500">Ditampilkan kepada peserta sesuai urutan berikut.</p>
              {benefits.map((benefit, index) => <div key={index} className="flex items-center gap-1">
                <Input aria-label={`Benefit ${index + 1}`} maxLength={300} value={benefit} onChange={(e) => setBenefits(benefits.map((item, i) => i === index ? e.target.value : item))} className="h-10 rounded-xl border-0 bg-slate-100 shadow-none" />
                <Button type="button" variant="ghost" size="icon" aria-label={`Naikkan benefit ${index + 1}`} disabled={index === 0} onClick={() => moveBenefit(index, -1)}><ArrowUp /></Button>
                <Button type="button" variant="ghost" size="icon" aria-label={`Turunkan benefit ${index + 1}`} disabled={index === benefits.length - 1} onClick={() => moveBenefit(index, 1)}><ArrowDown /></Button>
                <Button type="button" variant="destructive" size="icon" aria-label={`Hapus benefit ${index + 1}`} onClick={() => setBenefits(benefits.filter((_, i) => i !== index))}><Trash2 /></Button>
              </div>)}
              <Button type="button" variant="secondary" disabled={benefits.length >= 50} onClick={() => setBenefits([...benefits, ''])}><Plus />Tambah Benefit</Button>
            </fieldset>
            <fieldset className="space-y-3">
              <legend className="mb-2 text-sm font-semibold text-slate-800">Periode penjualan</legend>
              <p className="text-xs leading-relaxed text-slate-500">Isi tanggal mulai agar paket dapat dijual. Tanpa tanggal mulai dan selesai, paket berstatus tidak aktif. Periode ini tidak membatasi akses yang sudah dibeli.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>Tanggal mulai<Input type="datetime-local" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={fieldClass} /></label>
                <label className={labelClass}>Tanggal selesai<Input type="datetime-local" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={fieldClass} /></label>
              </div>
            </fieldset>
          </fieldset>
          {(validation || error) && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{validation || error?.message}</p>}
          <DialogFooter>
            <Button type="button" variant="secondary" disabled={pending} onClick={onClose}>Batal</Button>
            <Button type="submit" disabled={pending || (!!pkg && (groups.isPending || groups.isError))} className="bg-brand text-white hover:bg-brand-secondary">{pending ? 'Menyimpan...' : pkg ? 'Simpan Perubahan' : 'Tambah Paket'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
