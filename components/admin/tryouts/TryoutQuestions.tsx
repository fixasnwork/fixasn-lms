'use client';

import Image from 'next/image';
import { useState } from 'react';
import { ArrowDown, ArrowUp, BookOpen, CircleCheck, Pencil, Plus, Search, Unlink } from 'lucide-react';
import { toast } from 'sonner';
import AdminSelect from '@/components/admin/AdminSelect';
import QuestionBankPicker from '@/components/admin/QuestionBankPicker';
import { Badge } from '@/components/shadcn/badge';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { Skeleton } from '@/components/shadcn/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/shadcn/dialog';
import { useTryoutQuestions } from '@/hooks/useTryoutQueries';
import { useQuestionTopics } from '@/hooks/useQuestionTopics';
import { useAdminTryoutQuestions } from '@/hooks/useAdminTryoutQuestions';
import type { Question, Tryout } from '@/lib/types';
import TryoutQuestionForm from './TryoutQuestionForm';

export default function TryoutQuestions({ tryout }: { tryout: Tryout }) {
  const query = useTryoutQuestions(tryout.id);
  const topics = useQuestionTopics();
  const mutations = useAdminTryoutQuestions(tryout.id);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [topic, setTopic] = useState('all');
  const [picker, setPicker] = useState(false);
  const [editor, setEditor] = useState<Question | 'new' | null>(null);
  const [remove, setRemove] = useState<Question | null>(null);
  const questions = query.data ?? [];
  const busy = mutations.save.isPending || mutations.unlink.isPending || mutations.reorder.isPending;
  const filtered = category !== 'all' || topic !== 'all' || !!search.trim();
  const results = questions.filter((question) => question.question.toLocaleLowerCase('id-ID').includes(search.trim().toLocaleLowerCase('id-ID')) && (category === 'all' || question.category === category) && (topic === 'all' || (topic === 'none' ? question.topicId == null : question.topicId === Number(topic))));
  const topicName = (question: Question) => question.topicId == null ? 'Belum ditentukan' : topics.data?.find((item) => item.id === question.topicId)?.name ?? question.topicName ?? 'Topik belum tersedia';

  function move(id: number, direction: number) {
    if (busy || filtered || query.isFetching || query.isError) return;
    const ids = questions.map((question) => question.id);
    const index = ids.indexOf(id);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= ids.length) return;
    [ids[index], ids[next]] = [ids[next], ids[index]];
    mutations.reorder.mutate(ids, { onSuccess: () => toast.success('Urutan soal berhasil disimpan') });
  }

  return <section aria-label="Soal tryout" className="space-y-5">
    <div className="flex flex-col gap-4 rounded-2xl bg-white p-5 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-lg font-semibold">Soal Tryout</h2><p className="mt-2 text-sm leading-relaxed text-slate-500">Susun soal dan bobot yang digunakan dalam tryout ini.</p></div><div className="flex flex-wrap gap-2"><Button variant="secondary" disabled={busy || query.isPending || query.isError} onClick={() => setPicker(true)}><BookOpen aria-hidden="true" />Pilih dari Bank Soal</Button><Button disabled={busy || query.isPending || query.isError} onClick={() => { mutations.save.reset(); setEditor('new'); }}><Plus aria-hidden="true" />Tambah Soal</Button></div></div>
    <div className="flex flex-col gap-3 lg:flex-row"><div className="relative min-w-0 flex-1"><Search aria-hidden="true" className="absolute top-3 left-3 size-4 text-slate-400" /><Input aria-label="Cari soal tryout" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari teks pertanyaan..." className="h-10 rounded-xl border-0 bg-white pl-10 shadow-none" /></div><div className="grid grid-cols-2 gap-2 sm:flex"><div className="min-w-0 sm:w-44"><AdminSelect className="bg-white" label="Filter kategori soal" value={category} onChange={(value) => { setCategory(value); setTopic('all'); }} options={[{ value: 'all', label: 'Semua kategori' }, ...['TWK', 'TIU', 'TKP', ...(tryout.type === 'SKB' ? ['SKB'] : [])].map((value) => ({ value, label: value }))]} /></div><div className="min-w-0 sm:w-56"><AdminSelect className="bg-white" label="Filter topik soal" value={topic} onChange={setTopic} options={[{ value: 'all', label: 'Semua topik' }, { value: 'none', label: 'Belum ditentukan' }, ...(topics.data ?? []).filter((item) => category === 'all' || item.category === category || item.category === 'SKB').map((item) => ({ value: String(item.id), label: item.name }))]} /></div></div></div>
    {topics.isError && <div role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-700">Topik belum berhasil dimuat.<Button variant="ghost" onClick={() => void topics.refetch()}>Coba Lagi</Button></div>}
    {query.isError && <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">Daftar soal belum berhasil dimuat atau diperbarui.<Button variant="ghost" onClick={() => void query.refetch()}>Coba Lagi</Button></div>}
    {mutations.reorder.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{mutations.reorder.error.message}<Button variant="ghost" onClick={() => { mutations.reorder.reset(); void query.refetch(); }}>Muat Ulang Soal</Button></p>}
    <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-500"><p role="status">{query.isPending ? 'Memuat soal...' : `${results.length} dari ${questions.length} soal${mutations.reorder.isPending ? ' · Menyimpan urutan...' : ''}`}</p>{filtered && <p>Hapus filter untuk mengubah urutan soal.</p>}</div>
    {query.isPending ? <Skeleton className="h-80 rounded-2xl" /> : query.data && results.length === 0 ? <div className="rounded-2xl bg-white p-10 text-center"><h3 className="font-semibold">{filtered ? 'Soal tidak ditemukan' : 'Belum ada soal dalam tryout ini'}</h3><p className="mt-2 text-sm text-slate-500">{filtered ? 'Coba kata kunci atau filter lain.' : 'Tambahkan soal manual atau pilih dari Bank Soal.'}</p>{filtered && <Button variant="secondary" className="mt-4" onClick={() => { setSearch(''); setCategory('all'); setTopic('all'); }}>Reset Filter</Button>}</div> : <ol className="space-y-4">{results.map((question) => {
      const index = questions.findIndex((item) => item.id === question.id);
      return <li key={question.id} className="space-y-4 rounded-2xl bg-white p-5"><div className="flex flex-col justify-between gap-3 sm:flex-row"><div className="min-w-0"><div className="flex flex-wrap gap-2"><Badge className="border-0 bg-brand text-white">No. {index + 1}</Badge><Badge className="border-0 bg-blue-50 text-blue-700">{question.category}</Badge></div><p className="mt-2 text-xs text-slate-500">{topicName(question)}</p></div><div className="flex flex-wrap items-center gap-1"><Button variant="ghost" size="icon" aria-label={`Naikkan soal ${index + 1}`} disabled={busy || filtered || query.isFetching || query.isError || index === 0} onClick={() => move(question.id, -1)}><ArrowUp /></Button><Button variant="ghost" size="icon" aria-label={`Turunkan soal ${index + 1}`} disabled={busy || filtered || query.isFetching || query.isError || index === questions.length - 1} onClick={() => move(question.id, 1)}><ArrowDown /></Button><Button variant="secondary" disabled={busy || query.isError} aria-label={`Edit soal ${index + 1}`} onClick={() => { mutations.save.reset(); setEditor(question); }}><Pencil aria-hidden="true" />Edit</Button><Button variant="destructive" disabled={busy || query.isError} aria-label={`Lepas soal ${index + 1}`} onClick={() => { mutations.unlink.reset(); setRemove(question); }}><Unlink aria-hidden="true" />Lepas</Button></div></div>
        <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{question.question || 'Soal berupa gambar'}</p>{question.questionImage && <Image src={question.questionImage} alt={`Gambar soal ${index + 1}`} width={640} height={360} className="h-auto max-h-72 w-auto max-w-full rounded-xl object-contain" />}
        <ul aria-label="Pilihan jawaban" className="space-y-2">
          {question.options.map((option, optionIndex) => {
            const isCorrect = question.correctAnswer === optionIndex;
            return <li key={optionIndex} className={`rounded-xl p-3 text-sm ${isCorrect ? 'bg-emerald-50 text-emerald-900' : 'bg-slate-50 text-slate-700'}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex min-w-0 flex-1 items-start gap-2">
                  {isCorrect && <><CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-600" /><span className="sr-only">Kunci jawaban:</span></>}
                  <p className="min-w-0 whitespace-pre-wrap break-words"><strong>{String.fromCharCode(65 + optionIndex)}.</strong> {option.optionText}</p>
                </div>
                <span className={`text-xs ${isCorrect ? 'text-emerald-700' : 'text-violet-700'}`}>Bobot {question.optionWeights?.[optionIndex] ?? option.tkpValue ?? 0}</span>
              </div>
              {option.optionImage && <Image src={option.optionImage} alt={`Gambar pilihan ${String.fromCharCode(65 + optionIndex)}`} width={320} height={180} className="mt-2 h-auto max-h-40 w-auto max-w-full rounded-lg object-contain" />}
            </li>;
          })}
        </ul>
        <details className="rounded-xl bg-slate-50 p-4"><summary className="cursor-pointer text-sm font-medium">Pembahasan</summary><div className="mt-4 space-y-3"><p className="text-sm leading-relaxed whitespace-pre-wrap">{question.explanation || 'Belum ada pembahasan teks.'}</p>{question.explanationImage && <Image src={question.explanationImage} alt="Gambar pembahasan" width={640} height={360} className="h-auto max-h-72 w-auto max-w-full rounded-xl object-contain" />}</div></details>
      </li>;
    })}</ol>}
    {picker && <QuestionBankPicker tryoutId={tryout.id} tryoutName={tryout.name} tryoutType={tryout.type ?? 'SKD'} positionId={tryout.positionId} onClose={() => setPicker(false)} onAttached={(count) => { setPicker(false); toast.success(`${count} soal ditambahkan ke tryout`); }} />}
    {editor && <TryoutQuestionForm tryout={tryout} question={editor === 'new' ? undefined : editor} pending={mutations.save.isPending} error={mutations.save.error?.message} onClose={() => setEditor(null)} onSave={(input) => mutations.save.mutate({ id: editor === 'new' ? undefined : editor.id, input }, { onSuccess: () => { setEditor(null); toast.success('Soal berhasil disimpan'); } })} />}
    {remove && <Dialog open onOpenChange={(open) => { if (!open && !mutations.unlink.isPending) setRemove(null); }}><DialogContent overlayClassName="bg-black/40 backdrop-blur-none supports-backdrop-filter:backdrop-blur-none" className="rounded-2xl ring-0" showCloseButton={!mutations.unlink.isPending}><DialogHeader><DialogTitle>Lepas Soal dari Tryout?</DialogTitle><DialogDescription>Soal tetap tersedia di Bank Soal dan tryout lain yang memakainya. Riwayat peserta dengan snapshot tidak berubah.</DialogDescription></DialogHeader>{mutations.unlink.error && <p role="alert" className="text-sm text-red-700">{mutations.unlink.error.message}</p>}<DialogFooter><Button variant="secondary" disabled={mutations.unlink.isPending} onClick={() => setRemove(null)}>Batal</Button><Button variant="destructive" disabled={mutations.unlink.isPending} onClick={() => mutations.unlink.mutate(remove.id, { onSuccess: () => { setRemove(null); toast.success('Soal dilepas dari tryout'); } })}>{mutations.unlink.isPending ? 'Melepas...' : 'Lepas Soal'}</Button></DialogFooter></DialogContent></Dialog>}
  </section>;
}
