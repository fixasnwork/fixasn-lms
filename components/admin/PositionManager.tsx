'use client';

import { useState } from 'react';
import { usePositions, useSavePosition } from '@/hooks/usePositions';
import { Button, Modal } from '@/components/ui';

export default function PositionManager({ onClose }: { onClose: () => void }) {
  const query = usePositions();
  const save = useSavePosition();
  const [name, setName] = useState('');
  const [editId, setEditId] = useState<number>();
  return <Modal open title="Kelola Jabatan SKB" onClose={onClose} width={620}>
    <p className="mb-4 text-sm text-gray-600">Jabatan nonaktif tidak dapat dipilih untuk tryout baru. Tryout dan riwayat yang sudah ada tetap tersedia.</p>
    <form className="flex flex-wrap gap-2" onSubmit={(event) => {
      event.preventDefault();
      save.mutate({ id: editId, name }, { onSuccess: () => { setName(''); setEditId(undefined); } });
    }}>
      <input aria-label="Nama jabatan" required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} className="min-h-11 min-w-0 flex-1 rounded-lg bg-gray-100 px-3 text-sm" />
      <Button type="submit" disabled={save.isPending || !name.trim()}>{editId ? 'Simpan Nama' : 'Tambah'}</Button>
      {editId && <Button variant="ghost" onClick={() => { setEditId(undefined); setName(''); }}>Batal</Button>}
    </form>
    {save.error && <p role="alert" className="mt-3 text-sm text-red-700">{save.error.message}</p>}
    {query.isPending ? <p role="status" className="mt-4 text-sm">Memuat jabatan...</p> : query.isError ? <button type="button" onClick={() => void query.refetch()} className="mt-4 text-sm text-red-700">Gagal memuat. Coba lagi</button> :
      <ul className="mt-4 space-y-2">{query.data?.map((position) => <li key={position.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gray-50 p-3 text-sm">
        <span>{position.name} {!position.isActive && '(Nonaktif)'}</span><div className="flex gap-2">
          <Button size="sm" variant="ghost" disabled={save.isPending} onClick={() => { setEditId(position.id); setName(position.name); }}>Edit</Button>
          <Button size="sm" variant="ghost" disabled={save.isPending} onClick={() => save.mutate({ id: position.id, isActive: !position.isActive })}>{position.isActive ? 'Nonaktifkan' : 'Aktifkan'}</Button>
        </div>
      </li>)}</ul>}
  </Modal>;
}
