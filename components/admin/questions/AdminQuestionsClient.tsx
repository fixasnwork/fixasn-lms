'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BookOpen, BriefcaseBusiness, ChevronLeft, ChevronRight, ExternalLink, Plus, RotateCcw, Search, Tags, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import AdminSelect from '@/components/admin/AdminSelect';
import QuestionTopicManager from '@/components/admin/QuestionTopicManager';
import PositionManager from '@/components/admin/PositionManager';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { Skeleton } from '@/components/shadcn/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/shadcn/dialog';
import { usePositions } from '@/hooks/usePositions';
import { useQuestionTopics } from '@/hooks/useQuestionTopics';
import { useAdminQuestionCatalog, useAdminQuestionMutations } from '@/hooks/useAdminQuestionCatalog';
import type { CatalogQuestion, QuestionCatalogFilters } from '@/lib/adminQuestionCatalog';
import QuestionForm from './QuestionForm';
import QuestionDataTable from './QuestionDataTable';
import QuestionPreviewDialog from './QuestionPreviewDialog';

const initialFilters: QuestionCatalogFilters = { page: 1, search: '', usage: 'all', category: 'all', position: 'all', topic: 'all' };
const overlay = 'bg-black/40 backdrop-blur-none supports-backdrop-filter:backdrop-blur-none';

export default function AdminQuestionsClient() {
  const [filters, setFilters] = useState(initialFilters);
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState<{ question?: CatalogQuestion; duplicate?: boolean } | null>(null);
  const [remove, setRemove] = useState<CatalogQuestion | null>(null);
  const [usage, setUsage] = useState<CatalogQuestion | null>(null);
  const [preview, setPreview] = useState<CatalogQuestion | null>(null);
  const [topicsOpen, setTopicsOpen] = useState(false);
  const [positionsOpen, setPositionsOpen] = useState(false);
  const positions = usePositions();
  const topics = useQuestionTopics();
  const query = useAdminQuestionCatalog(filters);
  const mutations = useAdminQuestionMutations();
  useEffect(() => {
    const timer = setTimeout(() => setFilters((previous) => previous.search === search.trim() ? previous : { ...previous, search: search.trim(), page: 1 }), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const busy = mutations.save.isPending || mutations.remove.isPending;
  const refreshing = query.isFetching || search.trim() !== filters.search;
  const data = query.data;
  const total = data?.total ?? 0;
  const activeRemoveTryouts = remove?.linkedTryouts.filter((tryout) => !tryout.deletedAt) ?? [];
  const removeUsed = activeRemoveTryouts.length > 0;
  const pages = Math.max(1, Math.ceil(total / (data?.pageSize ?? 20)), filters.page);
  const filtered = !!search.trim() || Object.entries(filters).some(([key, value]) => !['page', 'search'].includes(key) && value !== 'all');
  const filterTopics = (topics.data ?? []).filter((topic) => topic.category === 'SKB' || filters.usage === 'SKB' || filters.category === 'all' || topic.category === filters.category);

  function changeFilter(key: keyof QuestionCatalogFilters, value: string) {
    setFilters((previous) => ({ ...previous, [key]: value, page: 1,
      ...(key === 'usage' ? { category: 'all', topic: 'all', position: 'all' } : {}),
      ...(key === 'category' ? { topic: 'all' } : {}),
    }));
  }
  function resetFilters() { setSearch(''); setFilters(initialFilters); }
  function openEditor(question?: CatalogQuestion, duplicate = false) { mutations.save.reset(); setEditor({ question, duplicate }); }

  return <div className="min-w-0 space-y-6">
    <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div><p className="mb-2 text-sm text-slate-500">Konten & latihan peserta</p><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Bank Soal</h1><p className="mt-2 text-sm leading-relaxed text-slate-500">Kelola koleksi soal SKD dan SKB untuk digunakan di berbagai tryout.</p></div>
      <div className="flex flex-wrap gap-2"><Button variant="secondary" size="lg" className="rounded-xl bg-white" onClick={() => setTopicsOpen(true)}><Tags aria-hidden="true" />Kelola Topik</Button><Button variant="secondary" size="lg" className="rounded-xl bg-white" onClick={() => setPositionsOpen(true)}><BriefcaseBusiness aria-hidden="true" />Kelola Jabatan</Button><Button size="lg" className="rounded-xl bg-brand text-white hover:bg-brand-secondary" disabled={busy} onClick={() => openEditor()}><Plus aria-hidden="true" />Tambah Soal</Button></div>
    </header>
    <section aria-label="Filter bank soal" className="grid grid-cols-2 gap-3 lg:flex lg:items-center">
      <div className="relative col-span-2 min-w-0 lg:flex-[1.4]"><Search aria-hidden="true" className="absolute top-3 left-3 size-4 text-slate-400" /><Input aria-label="Cari soal" maxLength={200} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari teks pertanyaan..." className="h-10 rounded-xl border-0 bg-white pl-10 shadow-none" /></div>
      <div className="contents">
        <AdminSelect className="bg-white lg:w-0 lg:flex-1" label="Filter tipe soal" value={filters.usage} onChange={(value) => changeFilter('usage', value)} options={[{ value: 'all', label: 'Semua tipe' }, { value: 'SKD', label: 'SKD' }, { value: 'SKB', label: 'SKB' }]} />
        {filters.usage !== 'SKB' && <AdminSelect className="bg-white lg:w-0 lg:flex-1" label="Filter kategori soal" value={filters.category} onChange={(value) => changeFilter('category', value)} options={[{ value: 'all', label: 'Semua kategori' }, ...['TWK', 'TIU', 'TKP', ...(filters.usage === 'all' ? ['SKB'] : [])].map((value) => ({ value, label: value }))]} />}
        {filters.usage !== 'SKD' && <AdminSelect className="bg-white lg:w-0 lg:flex-1" label="Filter jabatan soal" value={filters.position} onChange={(value) => changeFilter('position', value)} options={[{ value: 'all', label: 'Semua jabatan' }, { value: 'unassigned', label: 'Jabatan belum ditentukan' }, ...(positions.data ?? []).map((position) => ({ value: String(position.id), label: `${position.name}${position.isActive ? '' : ' (Nonaktif)'}` }))]} />}
        <AdminSelect className="bg-white lg:w-0 lg:flex-1" label="Filter topik soal" value={filters.topic} onChange={(value) => changeFilter('topic', value)} options={[{ value: 'all', label: 'Semua topik' }, { value: 'unassigned', label: 'Topik belum ditentukan' }, ...filterTopics.map((topic) => ({ value: String(topic.id), label: `${topic.category} · ${topic.name}` }))]} />
        {filtered && <Button variant="secondary" className="h-10 rounded-xl bg-white lg:size-10 lg:shrink-0 lg:p-0" onClick={resetFilters}><RotateCcw aria-hidden="true" /><span className="lg:sr-only">Reset Filter</span></Button>}
      </div>
    </section>
    {(topics.isError || positions.isError) && <div role="alert" className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Sebagian pilihan topik atau jabatan gagal dimuat.<Button variant="ghost" onClick={() => { if (topics.isError) void topics.refetch(); if (positions.isError) void positions.refetch(); }}>Coba Lagi</Button></div>}
    {query.isError && <div role="alert" className="flex flex-wrap items-center gap-2 rounded-xl bg-red-50 p-4 text-sm text-red-700">{query.error.message}<Button variant="ghost" onClick={() => void query.refetch()}>Coba Lagi</Button></div>}
    <p role="status" className="text-sm text-slate-500">{query.isPending ? 'Memuat bank soal...' : refreshing ? 'Memperbarui daftar soal...' : `${total} soal${filtered ? ' sesuai filter' : ' dalam bank soal'}`}</p>
    {query.isPending ? <div className="space-y-4"><Skeleton className="h-56 rounded-2xl" /><Skeleton className="h-56 rounded-2xl" /></div> : data && data.questions.length === 0 ? <div className="rounded-2xl bg-white px-6 py-12 text-center"><BookOpen aria-hidden="true" className="mx-auto mb-4 size-9 text-brand/40" /><h2 className="font-semibold">{filtered ? 'Soal tidak ditemukan' : 'Belum ada soal'}</h2><p className="mt-2 text-sm text-slate-500">{filtered ? 'Coba kata kunci atau filter lain.' : 'Tambahkan soal pertama untuk melengkapi koleksi latihan.'}</p><Button variant="secondary" className="mt-4" onClick={filtered ? resetFilters : () => openEditor()}>{filtered ? 'Reset Filter' : 'Tambah Soal'}</Button></div> : <QuestionDataTable questions={data?.questions ?? []} positions={positions.data ?? []} page={filters.page} pageSize={data?.pageSize ?? 20} total={total} disabled={busy || refreshing || query.isError} onPreview={setPreview} onEdit={(question) => openEditor(question)} onDuplicate={(question) => openEditor(question, true)} onDelete={(question) => { mutations.remove.reset(); setRemove(question); }} onUsage={setUsage} />}
    {data && pages > 1 && <nav aria-label="Halaman bank soal" className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-500">Halaman {filters.page} dari {pages} · {data.pageSize} soal per halaman</p><div className="flex gap-2"><Button variant="secondary" className="bg-white" disabled={filters.page <= 1 || refreshing} onClick={() => setFilters((previous) => ({ ...previous, page: previous.page - 1 }))}><ChevronLeft aria-hidden="true" />Sebelumnya</Button><Button variant="secondary" className="bg-white" disabled={filters.page >= Math.ceil(total / data.pageSize) || refreshing} onClick={() => setFilters((previous) => ({ ...previous, page: previous.page + 1 }))}>Berikutnya<ChevronRight aria-hidden="true" /></Button></div></nav>}
    {preview && <QuestionPreviewDialog question={preview} onClose={() => setPreview(null)} />}
    {topicsOpen && <QuestionTopicManager onClose={() => setTopicsOpen(false)} />}
    {positionsOpen && <PositionManager onClose={() => setPositionsOpen(false)} />}
    {editor && <QuestionForm question={editor.question} defaultType={filters.usage === 'SKB' ? 'SKB' : 'SKD'} duplicate={editor.duplicate} pending={mutations.save.isPending} error={mutations.save.error?.message} onClose={() => setEditor(null)} onSave={(input) => mutations.save.mutate({ id: editor.duplicate ? undefined : editor.question?.id, input }, { onSuccess: () => { setEditor(null); if (editor.duplicate || !editor.question) resetFilters(); toast.success(editor.duplicate ? 'Duplikat soal berhasil disimpan' : 'Soal berhasil disimpan'); } })} />}
    {usage && <Dialog open onOpenChange={(open) => { if (!open) setUsage(null); }}><DialogContent overlayClassName={overlay} className="max-h-[85dvh] overflow-y-auto rounded-2xl ring-0"><DialogHeader><DialogTitle>Pemakaian Soal #{usage.id}</DialogTitle><DialogDescription>Perubahan konten soal berlaku pada semua tryout ini. Bobot masing-masing tryout tetap dipertahankan. Menghapus soal dari bank akan otomatis melepasnya dari semua tryout.</DialogDescription></DialogHeader><ul className="space-y-2">{usage.linkedTryouts.map((tryout) => <li key={tryout.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3"><div className="min-w-0"><p className="text-sm font-medium break-words">{tryout.name}</p><p className="mt-1 text-xs text-slate-500">{tryout.type}{tryout.deletedAt ? ' · Tryout sudah dihapus' : ''}</p></div>{!tryout.deletedAt && <Link href={`/admin/tryouts/${tryout.id}/edit?tab=soal`} className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2" aria-label={`Buka tryout ${tryout.name}`}>Buka<ExternalLink aria-hidden="true" className="size-4" /></Link>}</li>)}</ul></DialogContent></Dialog>}
    {remove && <Dialog open onOpenChange={(open) => { if (!open && !mutations.remove.isPending) setRemove(null); }}>
      <DialogContent overlayClassName={overlay} className="max-h-[85dvh] overflow-y-auto rounded-2xl ring-0" showCloseButton={!mutations.remove.isPending}>
        <DialogHeader>
          <DialogTitle>Hapus Soal #{remove.id}?</DialogTitle>
          <DialogDescription>{removeUsed
            ? 'Soal masih digunakan oleh tryout berikut. Jika dihapus, soal akan otomatis dilepas dari semua tryout dan dihapus dari bank soal.'
            : remove.linkedTryouts.length
              ? 'Soal ini hanya terhubung ke tryout yang sudah dihapus. Soal akan dilepas dari semua tryout dan dihapus dari bank soal.'
              : 'Soal ini tidak digunakan oleh tryout aktif dan akan dihapus dari bank soal.'}</DialogDescription>
        </DialogHeader>
        <p className="line-clamp-3 rounded-xl bg-slate-50 p-3 text-sm">{remove.question || 'Soal berupa gambar'}</p>
        {removeUsed && <ul aria-label="Tryout yang masih menggunakan soal" className="space-y-2">
          {activeRemoveTryouts.map((tryout) => <li key={tryout.id} className="flex items-center justify-between gap-3 rounded-xl bg-amber-50 p-3">
            <div className="min-w-0"><p className="text-sm font-medium break-words">{tryout.name}</p><p className="mt-1 text-xs text-slate-500">{tryout.type}</p></div>
            <Link href={`/admin/tryouts/${tryout.id}/edit?tab=soal`} className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2" aria-label={`Buka tryout ${tryout.name}`}>Buka<ExternalLink aria-hidden="true" className="size-4" /></Link>
          </li>)}
        </ul>}
        {mutations.remove.error && <p role="alert" className="text-sm text-red-700">{mutations.remove.error.message}</p>}
        <DialogFooter>
          <Button variant="secondary" disabled={mutations.remove.isPending} onClick={() => setRemove(null)}>Batal</Button>
          <Button variant="destructive" disabled={mutations.remove.isPending} onClick={() => mutations.remove.mutate(remove.id, { onSuccess: () => { setRemove(null); if (data?.questions.length === 1 && filters.page > 1) setFilters((previous) => ({ ...previous, page: previous.page - 1 })); toast.success('Soal berhasil dihapus'); } })}><Trash2 aria-hidden="true" />{mutations.remove.isPending ? 'Menghapus...' : 'Hapus Soal'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>}
  </div>;
}
