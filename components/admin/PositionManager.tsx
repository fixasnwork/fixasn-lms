'use client';

import { useState } from 'react';
import { usePositions, useSavePosition } from '@/hooks/usePositions';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/shadcn/dialog';

export default function PositionManager({ onClose }: { onClose: () => void }) {
  const query = usePositions();
  const save = useSavePosition();
  const [name, setName] = useState('');
  const [editId, setEditId] = useState<number>();
  return <Dialog open onOpenChange={(open) => { if (!open && !save.isPending) onClose(); }}><DialogContent overlayClassName="bg-black/40 backdrop-blur-none supports-backdrop-filter:backdrop-blur-none" className="max-h-[90dvh] overflow-y-auto rounded-2xl ring-0 sm:max-w-xl" showCloseButton={!save.isPending}>
    <DialogHeader><DialogTitle>Kelola Jabatan SKB</DialogTitle><DialogDescription>Jabatan nonaktif tidak dapat dipilih untuk tryout baru. Tryout dan riwayat yang sudah ada tetap tersedia.</DialogDescription></DialogHeader>
    <form className="flex flex-wrap gap-2" onSubmit={(event) => {
      event.preventDefault();
      if (save.isPending || !name.trim()) return;
      save.mutate({ id: editId, name }, { onSuccess: () => { setName(''); setEditId(undefined); } });
    }}>
      <Input aria-label="Nama jabatan" placeholder="Contoh: Perawat" disabled={save.isPending} required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} className="min-h-11 min-w-0 flex-1 rounded-xl border-0 bg-slate-100 px-3 text-sm shadow-none" />
      <Button type="submit" disabled={save.isPending || !name.trim()}>{editId ? 'Simpan Nama' : 'Tambah'}</Button>
      {editId && <Button type="button" variant="ghost" disabled={save.isPending} onClick={() => { setEditId(undefined); setName(''); }}>Batal</Button>}
    </form>
    {save.error && <p role="alert" className="mt-3 text-sm text-red-700">{save.error.message}</p>}
    {query.isPending ? <p role="status" className="mt-4 text-sm">Memuat jabatan...</p> : query.isError ? <button type="button" onClick={() => void query.refetch()} className="mt-4 text-sm text-red-700">Gagal memuat. Coba lagi</button> :
      <ul className="mt-4 space-y-2">{query.data?.map((position) => <li key={position.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gray-50 p-3 text-sm">
        <span>{position.name} {!position.isActive && '(Nonaktif)'}</span><div className="flex gap-2">
          <Button size="sm" variant="ghost" disabled={save.isPending} onClick={() => { setEditId(position.id); setName(position.name); }}>Edit</Button>
          <Button size="sm" variant="ghost" disabled={save.isPending} onClick={() => save.mutate({ id: position.id, isActive: !position.isActive })}>{position.isActive ? 'Nonaktifkan' : 'Aktifkan'}</Button>
        </div>
      </li>)}</ul>}
  </DialogContent></Dialog>;
}
