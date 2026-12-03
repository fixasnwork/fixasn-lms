'use client';

import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from '@/components/shadcn/combobox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/shadcn/dialog';
import { useSaveQuestionTopic } from '@/hooks/useQuestionTopics';
import type { QuestionCategory } from '@/lib/types';

interface TopicOption { value: string; label: string }
const normalize = (name: string) => name.trim().replace(/\s+/g, ' ');

export default function QuestionTopicSelect({ category, options, value, onChange, disabled }: {
  category: QuestionCategory; options: TopicOption[]; value: string; onChange: (value: string) => void; disabled: boolean;
}) {
  const save = useSaveQuestionTopic();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [created, setCreated] = useState<TopicOption[]>([]);
  const optionMap = new Map(options.map((option) => [option.value, option]));
  for (const option of created) optionMap.set(option.value, option);
  const items = [...optionMap.values()];
  const selected = items.find((option) => option.value === value) ?? null;
  const query = normalize(search);
  const noMatch = !!query && !items.some((option) => option.label.toLocaleLowerCase('id-ID').includes(query.toLocaleLowerCase('id-ID')));

  function openCreate() {
    if (disabled || save.isPending) return;
    save.reset();
    setName(query.slice(0, 120));
    setOpen(false);
    setCreating(true);
  }

  function createTopic(event: FormEvent<HTMLFormElement>) {
    // This dialog is portaled from the question form; stop its submit bubbling to that form.
    event.preventDefault();
    event.stopPropagation();
    const normalized = normalize(name);
    if (disabled || save.isPending || !normalized || normalized.length > 120) return;
    const existing = items.find((option) => option.value !== 'none' && normalize(option.label).toLocaleLowerCase('id-ID') === normalized.toLocaleLowerCase('id-ID'));
    if (existing) {
      onChange(existing.value);
      setSearch('');
      setCreating(false);
      return;
    }
    save.mutate({ category, name: normalized }, { onSuccess: (topic) => {
      const option = { value: String(topic.id), label: topic.name };
      setCreated((previous) => [...previous.filter((item) => item.value !== option.value), option]);
      onChange(option.value);
      setSearch('');
      setCreating(false);
    } });
  }

  return <>
    <div className="min-w-0">
      <div className="min-w-0 flex-1"><Combobox items={items} value={selected} inputValue={open ? search : value === 'none' ? '' : selected?.label ?? ''} open={open} onOpenChange={(next, details) => { if (next && details.reason !== 'input-change') setSearch(''); setOpen(next); }} disabled={disabled || save.isPending} isItemEqualToValue={(a, b) => a.value === b.value} itemToStringLabel={(option) => option.label} onInputValueChange={(text, details) => { if (details.reason === 'input-change') setSearch(text); }} onValueChange={(option) => { if (option) { onChange(option.value); setSearch(''); } }}>
        <ComboboxInput aria-label="Topik soal" placeholder="Cari atau pilih topik..." disabled={disabled || save.isPending} className="min-h-10 w-full rounded-xl border-0 bg-slate-100 shadow-none" />
        <ComboboxContent><ComboboxEmpty>Topik tidak ditemukan.</ComboboxEmpty><ComboboxList>{(option: TopicOption) => <ComboboxItem key={option.value} value={option}>{option.label}</ComboboxItem>}</ComboboxList>{noMatch && <div className="p-2"><Button type="button" className="w-full justify-start whitespace-normal bg-primary text-left text-primary-foreground hover:bg-primary/90" onClick={openCreate}><Plus aria-hidden="true" />Tambah topik “{query}”</Button></div>}</ComboboxContent>
      </Combobox></div>
    </div>
    {creating && <Dialog open onOpenChange={(next) => { if (!next && !save.isPending) setCreating(false); }}><DialogContent overlayClassName="bg-black/40 backdrop-blur-none supports-backdrop-filter:backdrop-blur-none" className="rounded-2xl ring-0" showCloseButton={!save.isPending}>
      <DialogHeader><DialogTitle>Tambah Topik Baru</DialogTitle><DialogDescription>Topik ini akan ditambahkan ke {category} dan langsung dipilih untuk soal.</DialogDescription></DialogHeader>
      <form onSubmit={createTopic} className="space-y-5"><label className="block text-sm font-medium">Nama topik<Input autoFocus required maxLength={120} value={name} disabled={save.isPending} onChange={(event) => setName(event.target.value)} placeholder="Masukkan nama topik" className="mt-2 h-11 rounded-xl border-0 bg-slate-100 shadow-none" /></label>{save.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{save.error.message}</p>}<DialogFooter><Button type="button" variant="secondary" disabled={save.isPending} onClick={() => setCreating(false)}>Batal</Button><Button type="submit" disabled={save.isPending || !normalize(name)}>{save.isPending ? 'Menyimpan...' : 'Simpan Topik'}</Button></DialogFooter></form>
    </DialogContent></Dialog>}
  </>;
}
