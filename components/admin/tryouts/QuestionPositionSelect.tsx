'use client';

import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/shadcn/dialog';
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from '@/components/shadcn/combobox';
import { useSavePosition } from '@/hooks/usePositions';
import type { Position } from '@/lib/types';

interface PositionOption { id: number; label: string }

export default function QuestionPositionSelect({ positions, value, onChange, disabled, onCreated }: {
  positions: Position[]; value: number[]; onChange: (ids: number[]) => void; disabled: boolean; onCreated?: (position: Position) => void;
}) {
  const save = useSavePosition();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [validation, setValidation] = useState('');
  const [created, setCreated] = useState<Position[]>([]);
  const positionMap = new Map(positions.map((position) => [position.id, position]));
  for (const position of created) positionMap.set(position.id, position);
  const options: PositionOption[] = [{ id: 0, label: 'Belum ditentukan' }, ...[...positionMap.values()].filter((position) => position.isActive || value.includes(position.id)).map((position) => ({ id: position.id, label: `${position.name}${position.isActive ? '' : ' (Nonaktif)'}` }))];
  for (const id of value) {
    if (!options.some((option) => option.id === id)) options.push({ id, label: `Jabatan tersimpan #${id}` });
  }

  function openCreate() {
    if (disabled || save.isPending) return;
    save.reset();
    setValidation('');
    setName(search.trim().slice(0, 120));
    setOpen(false);
    setCreating(true);
  }

  function createPosition(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    const normalized = name.trim().replace(/\s+/g, ' ');
    if (disabled || save.isPending || !normalized || normalized.length > 120) return;
    const existing = [...positionMap.values()].find((position) => position.name.toLocaleLowerCase('id-ID') === normalized.toLocaleLowerCase('id-ID'));
    if (existing) {
      if (!existing.isActive && !value.includes(existing.id)) { setValidation('Jabatan sudah ada dan nonaktif. Aktifkan melalui Kelola Jabatan SKB.'); return; }
      onChange([existing.id]);
      setSearch('');
      setCreating(false);
      return;
    }
    save.mutate({ name: normalized }, { onSuccess: (position) => {
      setCreated((previous) => [...previous.filter((item) => item.id !== position.id), position]);
      onCreated?.(position);
      onChange([position.id]);
      setSearch('');
      setCreating(false);
    } });
  }

  const selected = options.find((option) => option.id === (value[0] ?? 0)) ?? null;
  const query = search.trim();
  const noMatch = !!query && !options.some((option) => option.label.toLocaleLowerCase('id-ID').includes(query.toLocaleLowerCase('id-ID')));
  return <>
    <div className="min-w-0"><div className="min-w-0 flex-1"><Combobox items={options} value={selected} inputValue={open ? search : selected?.id ? selected.label : ''} open={open} onOpenChange={(next, details) => { if (next && details.reason !== 'input-change') setSearch(''); setOpen(next); }} onInputValueChange={(text, details) => { if (details.reason === 'input-change') setSearch(text); }} onValueChange={(option) => { if (option) { onChange(option.id ? [option.id] : []); setSearch(''); } }} isItemEqualToValue={(a, b) => a.id === b.id} itemToStringLabel={(option) => option.label} disabled={disabled || save.isPending}>
    <ComboboxInput aria-label="Jabatan SKB" placeholder="Cari atau pilih jabatan..." disabled={disabled || save.isPending} className="min-h-10 w-full rounded-xl border-0 bg-slate-100 shadow-none" />
    <ComboboxContent><ComboboxEmpty>Jabatan tidak ditemukan.</ComboboxEmpty><ComboboxList>{(option: PositionOption) => <ComboboxItem key={option.id} value={option}>{option.label}</ComboboxItem>}</ComboboxList>{noMatch && <div className="p-2"><Button type="button" className="w-full justify-start whitespace-normal bg-primary text-left text-primary-foreground hover:bg-primary/90" disabled={disabled || save.isPending} onClick={openCreate}><Plus aria-hidden="true" />Tambah jabatan “{query}”</Button></div>}</ComboboxContent>
    </Combobox></div></div>
    {creating && <Dialog open onOpenChange={(next) => { if (!next && !save.isPending) setCreating(false); }}><DialogContent overlayClassName="bg-black/40 backdrop-blur-none supports-backdrop-filter:backdrop-blur-none" className="rounded-2xl ring-0" showCloseButton={!save.isPending}>
      <DialogHeader><DialogTitle>Tambah Jabatan SKB</DialogTitle><DialogDescription>Jabatan baru akan langsung dipilih.</DialogDescription></DialogHeader>
      <form onSubmit={createPosition} className="space-y-5"><label className="block text-sm font-medium">Nama jabatan<Input autoFocus required maxLength={120} value={name} disabled={save.isPending} onChange={(event) => { setName(event.target.value); setValidation(''); }} placeholder="Contoh: Perawat" className="mt-2 h-11 rounded-xl border-0 bg-slate-100 shadow-none" /></label>{(validation || save.error) && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{validation || save.error?.message}</p>}<DialogFooter><Button type="button" variant="secondary" disabled={save.isPending} onClick={() => setCreating(false)}>Batal</Button><Button type="submit" disabled={save.isPending || !name.trim()}>{save.isPending ? 'Menyimpan...' : 'Simpan Jabatan'}</Button></DialogFooter></form>
    </DialogContent></Dialog>}
  </>;
}
