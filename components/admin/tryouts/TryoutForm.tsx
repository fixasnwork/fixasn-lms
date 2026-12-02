'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import AdminSelect from '@/components/admin/AdminSelect';
import QuestionPositionSelect from './QuestionPositionSelect';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { usePositions } from '@/hooks/usePositions';
import { useCreateTryout, useUpdateTryout } from '@/hooks/useTryoutQueries';
import type { Position, Tryout, TryoutType } from '@/lib/types';

function localDatetime(iso: string | null | undefined) {
  if (!iso) return '';
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const inputClass = 'mt-2 h-11 rounded-xl border-0 bg-slate-100 shadow-none';
const labelClass = 'block text-sm font-medium text-slate-700';

export default function TryoutForm({ tryout, onClose, onSaved }: { tryout?: Tryout; onClose: () => void; onSaved?: (saved: Tryout) => void }) {
  const positions = usePositions();
  const create = useCreateTryout();
  const update = useUpdateTryout();
  const [name, setName] = useState(tryout?.name ?? '');
  const [type, setType] = useState<TryoutType>(tryout?.type ?? 'SKD');
  const [positionId, setPositionId] = useState(String(tryout?.positionId ?? 'none'));
  const [createdPositions, setCreatedPositions] = useState<Position[]>([]);
  const [duration, setDuration] = useState(String(tryout?.durationMin ?? 100));
  const [order, setOrder] = useState(String(tryout?.sortOrder ?? 0));
  const [isTrial, setIsTrial] = useState(Boolean(tryout?.isTrial));
  const [start, setStart] = useState(localDatetime(tryout?.startDate));
  const [end, setEnd] = useState(localDatetime(tryout?.endDate));
  const [validation, setValidation] = useState('');
  const pending = create.isPending || update.isPending;
  const error = create.error || update.error;
  const positionMap = new Map(createdPositions.map((position) => [position.id, position]));
  for (const position of positions.data ?? []) positionMap.set(position.id, position);
  const allPositions = [...positionMap.values()];
  const eligiblePositions = allPositions.filter((position) => position.isActive || position.id === tryout?.positionId);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!name.trim()) { setValidation('Nama tryout wajib diisi.'); return; }
    if (!Number.isInteger(Number(duration)) || Number(duration) < 1 || Number(duration) > 300) { setValidation('Durasi harus bilangan bulat antara 1 dan 300 menit.'); return; }
    if (!Number.isSafeInteger(Number(order)) || Number(order) < 0) { setValidation('Urutan harus bilangan bulat minimal 0.'); return; }
    if (type === 'SKB' && (positions.isError || positions.isPending || !eligiblePositions.some((position) => position.id === Number(positionId)))) { setValidation('Pilih jabatan SKB yang tersedia.'); return; }
    if (start && end && new Date(start) >= new Date(end)) { setValidation('Tanggal selesai harus setelah tanggal mulai.'); return; }
    setValidation('');
    const data = {
      name: name.trim(), type, positionId: type === 'SKB' ? Number(positionId) : null,
      durationMin: Number(duration), sortOrder: Number(order), isTrial,
      startDate: start ? new Date(start).toISOString() : null,
      endDate: end ? new Date(end).toISOString() : null,
    };
    const options = { onSuccess: (result: { tryout: Tryout }) => { toast.success(tryout ? 'Tryout berhasil diperbarui' : 'Tryout berhasil ditambahkan'); if (onSaved) onSaved(result.tryout); else onClose(); } };
    if (tryout) update.mutate({ id: tryout.id, ...data }, options);
    else create.mutate(data, options);
  }

  return <section aria-label="Pengaturan tryout" className="rounded-2xl bg-white p-5 sm:p-6">
    <div className="mb-6"><h2 className="text-lg font-semibold">Pengaturan Tryout</h2><p className="mt-2 text-sm text-slate-500">Atur identitas, durasi, dan jadwal ketersediaan tryout.</p></div>
      <form onSubmit={save} className="space-y-6">
        <fieldset disabled={pending} className="min-w-0 space-y-5 disabled:opacity-60">
          <label className={labelClass}>Nama tryout<Input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Contoh: Tryout SKD 01" className={inputClass} /></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><p className={`${labelClass} mb-2`}>Tipe tryout</p><AdminSelect label="Tipe tryout" value={type} onChange={(value) => { setType(value as TryoutType); setPositionId(String(tryout?.positionId ?? 'none')); }} options={[{ value: 'SKD', label: 'SKD' }, { value: 'SKB', label: 'SKB' }]} /></div>
            {type === 'SKB' && <div><p className={`${labelClass} mb-2`}>Jabatan SKB</p><QuestionPositionSelect positions={allPositions} value={positionId === 'none' ? [] : [Number(positionId)]} onChange={(ids) => setPositionId(String(ids[0] ?? 'none'))} onCreated={(position) => setCreatedPositions((previous) => [...previous.filter((item) => item.id !== position.id), position])} disabled={pending || positions.isPending || positions.isError} />{positions.isError && <p role="alert" className="mt-2 text-xs text-red-700">Gagal memuat jabatan. <button type="button" className="underline" onClick={() => void positions.refetch()}>Coba lagi</button></p>}<p className="mt-2 text-xs text-slate-500">Wajib pilih satu jabatan. Cari nama baru untuk menambahkan jabatan.</p></div>}
          </div>
          {tryout && <p className="rounded-xl bg-blue-50 p-3 text-xs leading-relaxed text-blue-700">Tipe tryout hanya dapat diubah jika belum memiliki soal dan riwayat peserta.</p>}
          <div className="grid grid-cols-2 gap-4">
            <label className={labelClass}>Durasi (menit)<Input type="number" required min={1} max={300} step={1} value={duration} onChange={(event) => setDuration(event.target.value)} className={inputClass} /></label>
            <label className={labelClass}>Urutan tampilan<Input type="number" required min={0} step={1} value={order} onChange={(event) => setOrder(event.target.value)} className={inputClass} /></label>
          </div>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-amber-50 p-4 text-sm"><input type="checkbox" checked={isTrial} onChange={(event) => setIsTrial(event.target.checked)} className="size-4 accent-brand" /><span><span className="block font-medium">Tryout trial</span><span className="mt-1 block text-xs text-slate-500">Tandai tryout sebagai latihan percobaan.</span></span></label>
          <fieldset className="space-y-3"><legend className="mb-2 text-sm font-semibold">Periode ketersediaan</legend><p className="text-xs leading-relaxed text-slate-500">Isi tanggal mulai agar tryout aktif. Tanpa tanggal mulai dan selesai, statusnya tidak aktif. Kosongkan tanggal selesai untuk akses tanpa batas waktu.</p><div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>Tanggal mulai<Input type="datetime-local" value={start} onChange={(event) => setStart(event.target.value)} className={inputClass} /></label>
            <label className={labelClass}>Tanggal selesai<Input type="datetime-local" value={end} onChange={(event) => setEnd(event.target.value)} className={inputClass} /></label>
          </div></fieldset>
        </fieldset>
        {(validation || error) && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{validation || error?.message}</p>}
        <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="secondary" disabled={pending} onClick={onClose}>Batal</Button><Button type="submit" className="bg-brand text-white hover:bg-brand-secondary" disabled={pending || (type === 'SKB' && (positionId === 'none' || positions.isPending || positions.isError))}>{pending ? 'Menyimpan...' : tryout ? 'Simpan Perubahan' : 'Tambah Tryout'}</Button></div>
      </form>
  </section>;
}
