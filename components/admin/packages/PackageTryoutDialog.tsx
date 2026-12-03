'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { Skeleton } from '@/components/shadcn/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/shadcn/dialog';
import { useAllTryouts, usePackageTryouts, useSetPackageTryouts } from '@/hooks/useTryoutQueries';
import type { Package } from '@/lib/types';
import PackageSelect from './PackageSelect';

export default function PackageTryoutDialog({ pkg, onClose }: { pkg: Package; onClose: () => void }) {
  const catalog = useAllTryouts();
  const assigned = usePackageTryouts(pkg.id);
  const mutation = useSetPackageTryouts();
  // A null draft follows server data until the first user edit. Refetches never overwrite edits.
  const [draft, setDraft] = useState<Set<number> | null>(null);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('all');
  const [position, setPosition] = useState('all');
  const selected = draft ?? new Set(assigned.data?.map((tryout) => tryout.id));
  const loading = catalog.isPending || assigned.isPending;
  const failed = catalog.isError || assigned.isError;
  const positions = new Map<number, string>();
  for (const tryout of catalog.data ?? []) {
    if (tryout.type === 'SKB' && tryout.positionId != null && tryout.positionName) positions.set(tryout.positionId, tryout.positionName);
  }
  const positionOptions = [...positions].map(([id, name]) => ({ value: String(id), label: name })).sort((a, b) => a.label.localeCompare(b.label, 'id-ID'));
  const hasUnassigned = catalog.data?.some((tryout) => tryout.type === 'SKB' && (tryout.positionId == null || !tryout.positionName));
  const results = catalog.data?.filter((tryout) => {
    const matchesSearch = `${tryout.name} ${tryout.positionName ?? ''}`.toLocaleLowerCase('id-ID').includes(search.toLocaleLowerCase('id-ID').trim());
    const matchesType = type === 'all' || (tryout.type ?? 'SKD') === type;
    const matchesPosition = type !== 'SKB' || position === 'all' || (position === 'unassigned' ? tryout.positionId == null || !tryout.positionName : String(tryout.positionId) === position);
    return matchesSearch && matchesType && matchesPosition;
  }) ?? [];

  function toggle(id: number) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setDraft(next);
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}>
      <DialogContent overlayClassName="bg-black/40 backdrop-blur-none supports-backdrop-filter:backdrop-blur-none" className="max-h-[90dvh] overflow-y-auto rounded-2xl ring-0 sm:max-w-xl" showCloseButton={!mutation.isPending}>
        <DialogHeader><DialogTitle>Konten Paket</DialogTitle><DialogDescription>Pilih tryout yang termasuk dalam {pkg.name}.</DialogDescription></DialogHeader>
        <div className="relative"><Search aria-hidden="true" className="absolute top-3 left-3 size-4 text-slate-400" /><Input aria-label="Cari tryout" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama tryout..." className="h-10 rounded-xl border-0 bg-slate-100 pl-10 shadow-none" /></div>
        <div className="grid gap-2 sm:grid-cols-2">
          <PackageSelect label="Filter tipe tryout" value={type} onChange={(value) => { setType(value); setPosition('all'); }} options={[{ value: 'all', label: 'Semua tipe' }, { value: 'SKD', label: 'SKD' }, { value: 'SKB', label: 'SKB' }]} />
          {type === 'SKB' && <PackageSelect label="Filter jabatan SKB" value={position} onChange={setPosition} options={[{ value: 'all', label: 'Semua jabatan' }, ...positionOptions, ...(hasUnassigned ? [{ value: 'unassigned', label: 'Jabatan belum ditentukan' }] : [])]} />}
        </div>
        {!loading && !failed && <p role="status" className="text-xs text-slate-500">{results.length} tryout ditampilkan · {selected.size} dipilih dari semua tipe dan jabatan</p>}
        <div className="max-h-80 space-y-2 overflow-y-auto" aria-busy={loading}>
          {loading ? <div role="status"><span className="sr-only">Memuat tryout</span><Skeleton className="mb-2 h-20 w-full" /><Skeleton className="h-20 w-full" /></div> : failed ? (
            <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700"><p>Daftar tryout belum berhasil dimuat.</p><Button variant="ghost" onClick={() => { void catalog.refetch(); void assigned.refetch(); }}>Coba Lagi</Button></div>
          ) : results.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">{catalog.data?.length ? 'Tryout tidak ditemukan.' : 'Belum ada tryout. Tambahkan melalui menu Tryout.'}</p> : results.map((tryout) => (
            <label key={tryout.id} className={`flex cursor-pointer items-center gap-3 rounded-xl p-4 transition-colors ${selected.has(tryout.id) ? 'bg-brand/5' : 'bg-slate-50 hover:bg-slate-100'}`}>
              <input type="checkbox" checked={selected.has(tryout.id)} disabled={mutation.isPending} onChange={() => toggle(tryout.id)} className="size-4 shrink-0 accent-brand" />
              <span className="min-w-0"><span className="block text-sm font-medium text-slate-800">{tryout.name}</span><span className="mt-1 block text-xs text-slate-500">{tryout.type ?? 'SKD'}{tryout.type === 'SKB' && ' · ' + (tryout.positionName || 'Jabatan belum ditentukan')} · {tryout.durationMin} menit · {tryout._questionCount ?? 0} soal{tryout.isTrial ? ' · Trial' : ''}</span></span>
            </label>
          ))}
        </div>
        {mutation.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{mutation.error.message}</p>}
        <DialogFooter><Button variant="secondary" disabled={mutation.isPending} onClick={onClose}>Batal</Button><Button className="bg-brand text-white hover:bg-brand-secondary" disabled={loading || failed || mutation.isPending} onClick={() => mutation.mutate({ packageId: pkg.id, tryoutIds: [...selected] }, { onSuccess: () => { toast.success('Tryout dalam paket berhasil diperbarui'); onClose(); } })}>{mutation.isPending ? 'Menyimpan...' : `Simpan (${selected.size} tryout)`}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
