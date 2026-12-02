"use client";

import { useState } from "react";
import { Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/shadcn/dialog';
import AdminSelect from './AdminSelect';
import { useDeleteQuestionTopic, useQuestionTopics, useSaveQuestionTopic } from "@/hooks/useQuestionTopics";
import type { QuestionCategory, QuestionTopic } from "@/lib/types";

export default function QuestionTopicManager({ onClose }: { onClose: () => void }) {
  const query = useQuestionTopics();
  const save = useSaveQuestionTopic();
  const remove = useDeleteQuestionTopic();
  const [category, setCategory] = useState<QuestionCategory>("TWK");
  const [name, setName] = useState("");
  const [editId, setEditId] = useState<number | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<QuestionTopic | null>(null);
  const busy = save.isPending || remove.isPending;
  const topics = (query.data ?? []).filter((topic) => topic.category === category);

  function clearDraft() {
    setEditId(undefined);
    setName("");
    save.reset();
    remove.reset();
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}><DialogContent overlayClassName="bg-black/40 backdrop-blur-none supports-backdrop-filter:backdrop-blur-none" className="max-h-[90dvh] overflow-y-auto rounded-2xl ring-0 sm:max-w-xl" showCloseButton={!busy}>
      <DialogHeader><DialogTitle>Kelola Topik Soal</DialogTitle><DialogDescription>Kelola topik TWK, TIU, TKP, dan SKB. Menghapus topik tidak menghapus soalnya.</DialogDescription></DialogHeader>
      <form className="space-y-4" onSubmit={(event) => {
        event.preventDefault();
        if (!busy && name.trim()) save.mutate({ id: editId, category, name }, { onSuccess: clearDraft });
      }}>
        <div>
          <p className="mb-2 block text-sm font-medium text-slate-700">Kategori topik</p>
          <fieldset disabled={busy || editId !== undefined}><AdminSelect label="Kategori topik" value={category} onChange={(value) => { setCategory(value as QuestionCategory); clearDraft(); }} options={['TWK', 'TIU', 'TKP', 'SKB'].map((value) => ({ value, label: value }))} /></fieldset>
        </div>
        <div>
          <label htmlFor="topic-name" className="mb-1.5 block text-sm font-bold text-gray-700">Nama topik</label>
          <Input id="topic-name" required maxLength={120} value={name} disabled={busy} onChange={(event) => setName(event.target.value)}
            placeholder="Contoh: Pancasila" className="h-11 rounded-xl border-0 bg-slate-100 shadow-none" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="bg-brand text-white hover:bg-brand-secondary" disabled={busy || !name.trim()}>{editId ? <Save aria-hidden="true" /> : <Plus aria-hidden="true" />}{save.isPending ? "Menyimpan..." : editId ? "Simpan Perubahan" : "Tambah Topik"}</Button>
          {editId && <Button type="button" variant="secondary" disabled={busy} onClick={clearDraft}><X aria-hidden="true" />Batal Edit</Button>}
        </div>
      </form>
      {(save.error || remove.error) && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{save.error?.message || remove.error?.message}</p>}
      <div className="mt-2">
        <h3 className="mb-3 text-sm font-bold text-brand">Topik {category}</h3>
        {query.isPending ? <p role="status" className="text-sm text-gray-500">Memuat topik...</p> : query.isError ? (
          <div role="alert" className="text-sm text-red-700">{query.error.message} <button type="button" disabled={query.isFetching} onClick={() => void query.refetch()} className="rounded px-2 py-1 font-semibold underline">Coba Lagi</button></div>
        ) : topics.length ? (
          <ul className="space-y-2">
            {topics.map((topic) => (
              <li key={topic.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gray-50 p-3">
                <span className="min-w-0 break-words text-sm font-medium text-gray-800">{topic.name}</span>
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="secondary" disabled={busy} aria-label={`Edit topik ${topic.name}`} onClick={() => { clearDraft(); setEditId(topic.id); setName(topic.name); }} className="bg-blue-50 text-blue-700 hover:bg-blue-100"><Pencil aria-hidden="true" />Edit</Button>
                  <Button type="button" size="sm" variant="destructive" disabled={busy} aria-label={`Hapus topik ${topic.name}`} onClick={() => { remove.reset(); setDeleteTarget(topic); }}><Trash2 aria-hidden="true" />Hapus</Button>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-gray-500">Belum ada topik {category}. Tambahkan topik pertama di atas.</p>}
      </div>
      {deleteTarget && <Dialog open onOpenChange={(open) => { if (!open && !remove.isPending) setDeleteTarget(null); }}><DialogContent overlayClassName="bg-black/40 backdrop-blur-none supports-backdrop-filter:backdrop-blur-none" className="rounded-2xl ring-0" showCloseButton={!remove.isPending}><DialogHeader><DialogTitle>Hapus Topik?</DialogTitle><DialogDescription>Topik &quot;{deleteTarget.name}&quot; akan dihapus. Soal dengan topik ini menjadi &quot;Belum ditentukan&quot;.</DialogDescription></DialogHeader>{remove.error && <p role="alert" className="text-sm text-red-700">{remove.error.message}</p>}<DialogFooter><Button variant="secondary" disabled={remove.isPending} onClick={() => setDeleteTarget(null)}>Batal</Button><Button variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate(deleteTarget.id, { onSuccess: () => { if (editId === deleteTarget.id) clearDraft(); setDeleteTarget(null); } })}><Trash2 aria-hidden="true" />{remove.isPending ? 'Menghapus...' : 'Hapus Topik'}</Button></DialogFooter></DialogContent></Dialog>}
    </DialogContent></Dialog>
  );
}
