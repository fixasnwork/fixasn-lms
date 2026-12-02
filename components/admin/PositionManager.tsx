'use client';

import { useState } from 'react';
import { Pencil, Plus, Power, PowerOff, Save, X } from 'lucide-react';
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
      <Button type="submit" className="bg-brand text-white hover:bg-brand-secondary" disabled={save.isPending || !name.trim()}>{editId ? <Save aria-hidden="true" /> : <Plus aria-hidden="true" />}{editId ? 'Simpan Nama' : 'Tambah'}</Button>
      {editId && <Button type="button" variant="secondary" className="bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900" disabled={save.isPending} onClick={() => { setEditId(undefined); setName(''); }}><X aria-hidden="true" />Batal</Button>}
    </form>
    {save.error && <p role="alert" className="mt-3 text-sm text-red-700">{save.error.message}</p>}
    {query.isPending ? <p role="status" className="mt-4 text-sm">Memuat jabatan...</p> : query.isError ? <button type="button" onClick={() => void query.refetch()} className="mt-4 text-sm text-red-700">Gagal memuat. Coba lagi</button> :
      <ul className="mt-4 space-y-2">{query.data?.map((position) => <li key={position.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gray-50 p-3 text-sm">
        <span>{position.name} {!position.isActive && '(Nonaktif)'}</span><div className="flex gap-2">
          <Button size="sm" variant="secondary" className="bg-blue-50 text-blue-700 hover:bg-blue-100 hover:text-blue-800" disabled={save.isPending} onClick={() => { setEditId(position.id); setName(position.name); }}><Pencil aria-hidden="true" />Edit</Button>
          <Button size="sm" variant="secondary" className={position.isActive ? 'bg-red-50 text-red-700 hover:bg-red-100 hover:text-red-800' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800'} disabled={save.isPending} onClick={() => save.mutate({ id: position.id, isActive: !position.isActive })}>{position.isActive ? <PowerOff aria-hidden="true" /> : <Power aria-hidden="true" />}{position.isActive ? 'Nonaktifkan' : 'Aktifkan'}</Button>
        </div>
      </li>)}</ul>}
  </DialogContent></Dialog>;
}
