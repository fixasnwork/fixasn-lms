'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BriefcaseBusiness, ClipboardList, GraduationCap, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import AdminSelect from '@/components/admin/AdminSelect';
import PositionManager from '@/components/admin/PositionManager';
import { Badge } from '@/components/shadcn/badge';
import { Button } from '@/components/shadcn/button';
import { Card, CardContent } from '@/components/shadcn/card';
import { Input } from '@/components/shadcn/input';
import { Skeleton } from '@/components/shadcn/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/shadcn/dialog';
import { useAllTryouts, useDeleteTryout } from '@/hooks/useTryoutQueries';
import { getEntityStatus, type EntityStatus } from '@/lib/availability';
import type { Tryout } from '@/lib/types';


const statuses: Record<EntityStatus, { label: string; color: string }> = {
  active: { label: 'Aktif', color: 'bg-emerald-50 text-emerald-700' },
  scheduled: { label: 'Terjadwal', color: 'bg-blue-50 text-blue-700' },
  expired: { label: 'Kedaluwarsa', color: 'bg-slate-100 text-slate-500' },
  inactive: { label: 'Tidak Aktif', color: 'bg-amber-50 text-amber-700' },
};
const surface = 'rounded-2xl bg-white shadow-none ring-0';

function scheduleLabel(tryout: Tryout) {
  const format = (date: string) => new Date(date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
  if (tryout.startDate && tryout.endDate) return `${format(tryout.startDate)} – ${format(tryout.endDate)}`;
  if (tryout.startDate) return `Mulai ${format(tryout.startDate)}`;
  if (tryout.endDate) return `Sampai ${format(tryout.endDate)}`;
  return 'Jadwal belum diatur';
}

function TryoutIdentity({ tryout }: { tryout: Tryout }) {
  return <div className="flex min-w-0 items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/5 text-brand"><ClipboardList aria-hidden="true" className="size-5" /></span><div className="min-w-0 space-y-2"><div className="flex flex-wrap items-center gap-1.5"><Badge className={`border-0 ${tryout.type === 'SKB' ? 'bg-violet-50 text-violet-700' : 'bg-blue-50 text-blue-700'}`}>{tryout.type ?? 'SKD'}</Badge>{tryout.isTrial && <Badge className="border-0 bg-amber-50 text-amber-700">Trial</Badge>}</div><h2 className="font-semibold whitespace-normal break-words text-slate-800">{tryout.name}</h2><p className="text-xs whitespace-normal text-slate-500">{tryout.type === 'SKB' ? tryout.positionName || 'Jabatan belum ditentukan' : 'Seleksi Kompetensi Dasar'} · Urutan {tryout.sortOrder}</p></div></div>;
}

function TryoutStatus({ tryout }: { tryout: Tryout }) {
  const status = statuses[getEntityStatus(tryout)];
  return <Badge className={`border-0 ${status.color}`}>{status.label}</Badge>;
}

function TryoutActions({ tryout, onEdit, onDelete }: { tryout: Tryout; onEdit: (tryout: Tryout) => void; onDelete: (tryout: Tryout) => void }) {
  return <div className="flex items-center justify-end gap-2"><Button variant="secondary" className="rounded-xl" aria-label={`Edit ${tryout.name}`} onClick={() => onEdit(tryout)}><Pencil aria-hidden="true" />Edit</Button><Button variant="destructive" size="icon" className="rounded-xl" aria-label={`Hapus ${tryout.name}`} onClick={() => onDelete(tryout)}><Trash2 aria-hidden="true" /></Button></div>;
}

function DeleteTryoutDialog({ tryout, onClose }: { tryout: Tryout; onClose: () => void }) {
  const mutation = useDeleteTryout();
  return <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}><DialogContent overlayClassName="bg-black/40 backdrop-blur-none supports-backdrop-filter:backdrop-blur-none" className="rounded-2xl ring-0" showCloseButton={!mutation.isPending}>
    <DialogHeader><DialogTitle>Hapus Tryout?</DialogTitle><DialogDescription>Tryout “{tryout.name}” akan dihapus dari daftar. Tindakan ini tidak bisa dibatalkan.</DialogDescription></DialogHeader>
    {mutation.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{mutation.error.message}</p>}
    <DialogFooter><Button variant="secondary" disabled={mutation.isPending} onClick={onClose}>Batal</Button><Button variant="destructive" disabled={mutation.isPending} onClick={() => mutation.mutate(tryout.id, { onSuccess: () => { toast.success('Tryout berhasil dihapus'); onClose(); } })}>{mutation.isPending ? 'Menghapus...' : 'Hapus Tryout'}</Button></DialogFooter>
  </DialogContent></Dialog>;
}

export default function AdminTryoutsClient() {
  const query = useAllTryouts();
  const router = useRouter();
  const tryouts = query.data ?? [];
  const [search, setSearch] = useState('');
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('all');
  const [position, setPosition] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState<Tryout | null>(null);
  const [showPositions, setShowPositions] = useState(false);
  const positions = new Map<number, string>();
  for (const tryout of tryouts) {
    if (tryout.type === 'SKB' && tryout.positionId != null && tryout.positionName) positions.set(tryout.positionId, tryout.positionName);
  }
  const filtered = tryouts.filter((tryout) => {
    const matchesSearch = `${tryout.name} ${tryout.positionName ?? ''}`.toLocaleLowerCase('id-ID').includes(search.trim().toLocaleLowerCase('id-ID'));
    const matchesType = type === 'all' || (tryout.type ?? 'SKD') === type;
    const matchesPosition = type !== 'SKB' || position === 'all' || (position === 'unassigned' ? tryout.positionId == null || !tryout.positionName : String(tryout.positionId) === position);
    return matchesSearch && matchesType && matchesPosition && (status === 'all' || getEntityStatus(tryout) === status);
  });
  const statistics = [
    { label: 'Total Tryout', value: tryouts.length, icon: ClipboardList, color: 'bg-brand text-white' },
    { label: 'Tryout SKD', value: tryouts.filter((tryout) => tryout.type !== 'SKB').length, icon: GraduationCap, color: 'bg-blue-600 text-white' },
    { label: 'Tryout SKB', value: tryouts.filter((tryout) => tryout.type === 'SKB').length, icon: BriefcaseBusiness, color: 'bg-violet-600 text-white' },
  ];

  function resetFilters() { setSearch(''); setType('all'); setStatus('all'); setPosition('all'); }

  return <div data-ui="admin-tryouts" className="mx-auto w-full max-w-[1440px] space-y-6 text-slate-900">
    <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"><div><p className="mb-2 text-sm text-slate-500">Konten & latihan peserta</p><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Kelola Tryout</h1><p className="mt-2 text-sm leading-relaxed text-slate-500">Kelola tryout SKD dan SKB, durasi, serta jadwal latihan.</p></div><div className="flex flex-wrap gap-2"><Button variant="secondary" size="lg" className="rounded-xl bg-white" onClick={() => setShowPositions(true)}><BriefcaseBusiness aria-hidden="true" />Kelola Jabatan SKB</Button><Button size="lg" className="rounded-xl bg-brand px-4 text-white hover:bg-brand-secondary" onClick={() => router.push('/admin/tryouts/new')}><Plus aria-hidden="true" />Tambah Tryout</Button></div></header>

    <div className="grid gap-3 sm:grid-cols-3" aria-label="Ringkasan tryout">{statistics.map(({ label, value, icon: Icon, color }) => <Card key={label} className={surface}><CardContent className="flex-row items-center gap-4"><span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${color}`}><Icon aria-hidden="true" className="size-5" /></span><div><p className="text-sm text-slate-500">{label}</p>{query.isPending ? <Skeleton className="mt-2 h-7 w-12" /> : <p className="mt-1 text-2xl font-semibold tabular-nums">{query.data ? value : '—'}</p>}</div></CardContent></Card>)}</div>

    <section aria-label="Daftar tryout" className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center"><div className="relative min-w-0 flex-1"><Search aria-hidden="true" className="absolute top-3 left-3 size-4 text-slate-400" /><Input aria-label="Cari tryout" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama tryout atau jabatan..." className="h-10 rounded-xl border-0 bg-white pl-10 shadow-none" /></div><div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <div className="min-w-0 sm:w-36"><AdminSelect className="bg-white" label="Filter tipe tryout" value={type} onChange={(value) => { setType(value); setPosition('all'); }} options={[{ value: 'all', label: 'Semua tipe' }, { value: 'SKD', label: 'SKD' }, { value: 'SKB', label: 'SKB' }]} /></div>
        <div className="min-w-0 sm:w-40"><AdminSelect className="bg-white" label="Filter status tryout" value={status} onChange={setStatus} options={[{ value: 'all', label: 'Semua status' }, ...Object.entries(statuses).map(([value, item]) => ({ value, label: item.label }))]} /></div>
        {type === 'SKB' && <div className="col-span-2 min-w-0 sm:w-48"><AdminSelect className="bg-white" label="Filter jabatan SKB" value={position} onChange={setPosition} options={[{ value: 'all', label: 'Semua jabatan' }, ...[...positions].map(([id, name]) => ({ value: String(id), label: name })).sort((a, b) => a.label.localeCompare(b.label, 'id-ID')), { value: 'unassigned', label: 'Jabatan belum ditentukan' }]} /></div>}
      </div></div>
      {query.isError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-700"><p>{query.data ? 'Pembaruan gagal. Menampilkan data tryout terakhir.' : 'Tryout belum berhasil dimuat.'}</p><Button variant="ghost" disabled={query.isFetching} onClick={() => void query.refetch()}>Coba Lagi</Button></div>}
      <p role="status" className="text-xs text-slate-500">{query.isPending ? 'Memuat tryout...' : query.data ? `Menampilkan ${filtered.length} dari ${tryouts.length} tryout` : 'Data tryout belum tersedia'}</p>
      {query.isPending ? <Skeleton className="h-80 rounded-2xl" /> : query.data && filtered.length === 0 ? <Card className={surface}><CardContent className="items-center py-10 text-center"><span className="mb-2 flex size-14 items-center justify-center rounded-2xl bg-brand/5 text-brand"><ClipboardList aria-hidden="true" className="size-7" /></span><h2 className="text-base font-semibold">{tryouts.length ? 'Tryout tidak ditemukan' : 'Mulai buat tryout pertamamu'}</h2><p className="text-sm text-slate-500">{tryouts.length ? 'Coba kata kunci lain atau ubah filter yang dipilih.' : 'Buat tryout SKD atau SKB untuk latihan peserta.'}</p><Button variant="secondary" onClick={tryouts.length ? resetFilters : () => router.push('/admin/tryouts/new')}>{tryouts.length ? 'Reset Filter' : 'Tambah Tryout'}</Button></CardContent></Card> : query.data && <>
        <div className="hidden overflow-hidden rounded-2xl bg-white p-4 md:block"><Table><TableHeader className="[&_tr]:border-0"><TableRow className="border-0 hover:bg-transparent"><TableHead className="w-[35%]">Tryout</TableHead><TableHead>Durasi</TableHead><TableHead>Soal</TableHead><TableHead>Jadwal</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Aksi</TableHead></TableRow></TableHeader><TableBody>{filtered.map((tryout) => <TableRow key={tryout.id} className="border-0"><TableCell className="py-5"><TryoutIdentity tryout={tryout} /></TableCell><TableCell>{tryout.durationMin} menit</TableCell><TableCell><span className={(tryout._questionCount ?? 0) === 0 ? 'text-amber-700' : 'text-slate-600'}>{tryout._questionCount ?? 0} soal</span></TableCell><TableCell className="max-w-44 text-xs whitespace-normal leading-relaxed text-slate-500">{scheduleLabel(tryout)}</TableCell><TableCell><TryoutStatus tryout={tryout} /></TableCell><TableCell><TryoutActions tryout={tryout} onEdit={(item) => router.push(`/admin/tryouts/${item.id}/edit`)} onDelete={setDeleteTarget} /></TableCell></TableRow>)}</TableBody></Table></div>
        <div className="space-y-3 md:hidden">{filtered.map((tryout) => <Card key={tryout.id} className={surface}><CardContent className="gap-4"><div className="flex items-start justify-between gap-3"><TryoutIdentity tryout={tryout} /><TryoutStatus tryout={tryout} /></div><p className="text-sm text-slate-600">{tryout.durationMin} menit · {tryout._questionCount ?? 0} soal</p><p className="text-xs leading-relaxed text-slate-500">{scheduleLabel(tryout)}</p><TryoutActions tryout={tryout} onEdit={(item) => router.push(`/admin/tryouts/${item.id}/edit`)} onDelete={setDeleteTarget} /></CardContent></Card>)}</div>
      </>}
    </section>
    {deleteTarget && <DeleteTryoutDialog tryout={deleteTarget} onClose={() => setDeleteTarget(null)} />}
    {showPositions && <PositionManager onClose={() => setShowPositions(false)} />}
  </div>;
}
