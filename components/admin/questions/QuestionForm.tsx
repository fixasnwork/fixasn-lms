'use client';

import { useState, type FormEvent } from 'react';
import AdminSelect from '@/components/admin/AdminSelect';
import ImageUpload from '@/components/admin/ImageUpload';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { Textarea } from '@/components/shadcn/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/shadcn/dialog';
import { usePositions } from '@/hooks/usePositions';
import { useQuestionTopics } from '@/hooks/useQuestionTopics';
import { defaultOptionWeights } from '@/lib/questionWeights';
import { getScore } from '@/lib/scoring';
import { validateQuestion, type AdminQuestionInput } from '@/lib/questionValidation';
import type { Question, QuestionCategory, Tryout, TryoutType } from '@/lib/types';
import QuestionPositionSelect from '../tryouts/QuestionPositionSelect';
import QuestionTopicSelect from '../tryouts/QuestionTopicSelect';

const field = 'mt-2 rounded-xl border-0 bg-slate-100 shadow-none';

export default function QuestionForm({ tryout, question, defaultType = 'SKD', duplicate = false, pending, error, onSave, onClose }: {
  tryout?: Tryout; question?: Question; defaultType?: TryoutType; duplicate?: boolean; pending: boolean; error?: string;
  onSave: (input: AdminQuestionInput) => void; onClose: () => void;
}) {
  const editing = !!question && !duplicate;
  const initialType = tryout?.type ?? defaultType;
  const topics = useQuestionTopics();
  const positions = usePositions();
  const [type, setType] = useState<TryoutType | 'both'>(question ? (question.usages?.includes('SKD') && question.usages.includes('SKB') ? 'both' : question.category === 'SKB' ? 'SKB' : question.usages?.includes('SKD') ? 'SKD' : question.usages?.includes('SKB') ? 'SKB' : initialType) : initialType);
  const [category, setCategory] = useState<QuestionCategory>(question?.category ?? (initialType === 'SKB' ? 'SKB' : 'TWK'));
  const [usages, setUsages] = useState<TryoutType[]>(question?.usages ?? [initialType]);
  const [positionIds, setPositionIds] = useState(question?.positionIds ?? (tryout?.positionId ? [tryout?.positionId] : []));
  const [topic, setTopic] = useState(String(question?.topicId ?? 'none'));
  const [text, setText] = useState(question?.question ?? '');
  const [image, setImage] = useState(question?.questionImage ?? '');
  const [options, setOptions] = useState(Array.from({ length: 5 }, (_, index) => ({ text: question?.options[index]?.optionText ?? '', image: question?.options[index]?.optionImage ?? '' })));
  const [answer, setAnswer] = useState<number | null>(question ? question.correctAnswer : 0);
  const [weights, setWeights] = useState(question ? question.optionWeights ?? Array.from({ length: 5 }, (_, index) => getScore(question, index)) : defaultOptionWeights(initialType === 'SKB' ? 'SKB' : 'TWK'));
  const [explanation, setExplanation] = useState(question?.explanation ?? '');
  const [explanationImage, setExplanationImage] = useState(question?.explanationImage ?? '');
  const [confirmed, setConfirmed] = useState(false);
  const [validation, setValidation] = useState('');
  const topicOptions = [{ value: 'none', label: 'Belum ditentukan' }, ...(topics.data ?? []).filter((item) => item.category === 'SKB' || item.category === category).map((item) => ({ value: String(item.id), label: item.name }))];
  if (!topicOptions.some((item) => item.value === topic)) topicOptions.push({ value: topic, label: 'Topik tersimpan (belum tersedia)' });

  function changeType(value: string) {
    if (value === type) return;
    const nextType = value as TryoutType | 'both';
    const nextUsages: TryoutType[] = nextType === 'both' ? ['SKD', 'SKB'] : [nextType];
    const nextCategory = nextType === 'SKB' ? 'SKB' : category === 'SKB' ? 'TWK' : category;
    const previousDefaults = defaultOptionWeights(tryout?.type === 'SKB' ? 'SKB' : category, answer ?? -1);
    if (weights.every((weight, index) => weight === previousDefaults[index])) setWeights(defaultOptionWeights(tryout?.type === 'SKB' ? 'SKB' : nextCategory, answer ?? -1));
    setType(nextType);
    setUsages(nextUsages);
    setCategory(nextCategory);
    if (!topics.data?.some((item) => item.id === Number(topic) && (item.category === 'SKB' || item.category === nextCategory))) setTopic('none');
    setPositionIds((previous) => nextUsages.includes('SKB') ? previous.length ? previous : tryout?.positionId ? [tryout.positionId] : [] : []);
    setValidation('');
  }

  function changeAnswer(value: string) {
    const next = value === 'none' ? null : Number(value);
    const scoringCategory = tryout?.type === 'SKB' ? 'SKB' : category;
    const previousDefaults = defaultOptionWeights(scoringCategory, answer ?? -1);
    if (weights.every((weight, index) => weight === previousDefaults[index])) setWeights(defaultOptionWeights(scoringCategory, next ?? -1));
    setAnswer(next);
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (pending || (editing && !confirmed)) return;
    const input: AdminQuestionInput = {
      confirmSharedEdit: editing && confirmed, category, usages, positionIds, topicId: topic === 'none' ? null : Number(topic), question: text.trim(), questionImage: image || null,
      correctAnswer: category === 'TKP' && !usages.includes('SKB') && tryout?.type !== 'SKB' ? null : answer,
      options: options.map((option, index) => ({ optionIndex: index, optionText: option.text.trim() || null, optionImage: option.image || null, tkpValue: weights[index] })),
      optionWeights: weights, explanation: explanation.trim(), explanationImage: explanationImage || null,
    };
    const invalid = validateQuestion(input);
    if (invalid) { setValidation(invalid); return; }
    if (tryout && tryout.type !== 'SKB' && category === 'SKB') { setValidation('Soal SKD wajib memiliki kategori TWK, TIU, atau TKP.'); return; }
    setValidation('');
    onSave(input);
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}><DialogContent overlayClassName="bg-black/40 backdrop-blur-none supports-backdrop-filter:backdrop-blur-none" className="max-h-[90dvh] overflow-y-auto rounded-2xl ring-0 sm:max-w-3xl" showCloseButton={!pending}>
    <DialogHeader><DialogTitle>{editing ? 'Edit Soal' : duplicate ? 'Duplikat Soal' : 'Tambah Soal'}</DialogTitle><DialogDescription>{tryout?.name ?? 'Bank Soal'} · Isi pertanyaan, kelima pilihan jawaban, bobot, dan pembahasan.</DialogDescription></DialogHeader>
    <form onSubmit={save} className="space-y-5"><fieldset disabled={pending} className="min-w-0 space-y-5 disabled:opacity-60">
      <div className="grid gap-4 sm:grid-cols-2">
        <div><p className="mb-2 text-sm font-medium">Tipe soal</p><AdminSelect label="Tipe soal" value={type} onChange={changeType} options={[{ value: 'SKD', label: 'SKD' }, { value: 'SKB', label: 'SKB' }, { value: 'both', label: 'SKD + SKB' }]} /></div>
        {type !== 'SKB' && <div><p className="mb-2 text-sm font-medium">Kategori</p><AdminSelect label="Kategori soal" value={category} onChange={(value) => { setCategory(value as QuestionCategory); if (!topics.data?.some((item) => item.id === Number(topic) && (item.category === 'SKB' || item.category === value))) setTopic('none'); setWeights(defaultOptionWeights(tryout?.type === 'SKB' ? 'SKB' : value as QuestionCategory, answer ?? -1)); }} options={['TWK', 'TIU', 'TKP'].map((value) => ({ value, label: value }))} /></div>}
        {usages.includes('SKB') && <div className={type === 'both' ? 'sm:col-span-2' : ''}><p className="mb-2 text-sm font-medium">Jabatan SKB</p><QuestionPositionSelect multiple positions={positions.data ?? []} value={positionIds} onChange={setPositionIds} disabled={pending || positions.isPending || positions.isError} /><p className="mt-2 text-xs text-slate-500">Opsional, boleh pilih beberapa jabatan. Label jabatan tidak membatasi akses soal.</p>{positions.isError && <p role="alert" className="mt-2 text-xs text-red-700">Jabatan gagal dimuat. <button type="button" className="underline" onClick={() => void positions.refetch()}>Coba lagi</button></p>}</div>}
      </div>
      {tryout && type === 'SKB' && category === 'SKB' && tryout.type !== 'SKB' && <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">Soal SKB hanya dapat ditambahkan ke tryout SKB.</p>}
      <div><p className="mb-2 text-sm font-medium">Topik soal</p><QuestionTopicSelect key={`${type}-${category}`} category={type === 'SKB' ? 'SKB' : category} value={topic} onChange={setTopic} options={topicOptions} disabled={pending || topics.isPending || topics.isError} />{topics.isError && <p role="alert" className="mt-2 text-xs text-red-700">Topik gagal dimuat. <button type="button" className="underline" onClick={() => void topics.refetch()}>Coba lagi</button></p>}</div>
      <label className="block text-sm font-medium">Pertanyaan<Textarea aria-label="Pertanyaan" value={text} onChange={(event) => setText(event.target.value)} rows={4} className={field} /></label><details className="rounded-xl bg-slate-50 p-3" open={!!image}><summary className="cursor-pointer text-sm font-medium">Gambar pertanyaan</summary><div className="mt-3"><ImageUpload value={image} onChange={setImage} /></div></details>
      <fieldset className="space-y-3"><legend className="mb-2 text-sm font-medium">Pilihan jawaban & {tryout ? 'bobot tryout' : 'bobot dasar'}</legend><p className="text-xs leading-relaxed text-slate-500">{tryout ? 'Bobot hanya berlaku untuk tryout ini. Bobot khusus tetap dipertahankan saat kunci diubah.' : 'Bobot dasar digunakan saat soal ditambahkan ke tryout. Bobot tryout yang sudah ada tetap dipertahankan.'}</p>{options.map((option, index) => <div key={index} className="rounded-xl bg-slate-50 p-4"><div className="grid grid-cols-[minmax(0,1fr)_80px] gap-3"><label className="text-sm font-medium">Pilihan {String.fromCharCode(65 + index)}<Textarea aria-label={`Pilihan ${String.fromCharCode(65 + index)}`} value={option.text} onChange={(event) => setOptions(options.map((item, i) => i === index ? { ...item, text: event.target.value } : item))} className={`${field} bg-white`} /></label><label className="text-sm font-medium">Bobot<Input aria-label={`Bobot ${String.fromCharCode(65 + index)}`} type="number" required min={0} max={2147483647} step={1} value={weights[index]} onChange={(event) => setWeights(weights.map((weight, i) => i === index ? Number(event.target.value) : weight))} className={`${field} bg-white`} /></label></div><details className="mt-3" open={!!option.image}><summary className="cursor-pointer text-xs text-slate-500">Gambar pilihan {String.fromCharCode(65 + index)}</summary><div className="mt-2"><ImageUpload value={option.image} onChange={(value) => setOptions(options.map((item, i) => i === index ? { ...item, image: value } : item))} /></div></details></div>)}</fieldset>
      {(category !== 'TKP' || usages.includes('SKB') || tryout?.type === 'SKB') && <div><p className="mb-2 text-sm font-medium">Kunci jawaban</p><AdminSelect label="Kunci jawaban" value={answer == null ? 'none' : String(answer)} onChange={changeAnswer} options={[{ value: 'none', label: 'Pilih kunci jawaban' }, ...['A', 'B', 'C', 'D', 'E'].map((label, index) => ({ value: String(index), label }))]} /></div>}
      <label className="block text-sm font-medium">Pembahasan<Textarea value={explanation} onChange={(event) => setExplanation(event.target.value)} rows={4} className={field} /></label><details className="rounded-xl bg-slate-50 p-3" open={!!explanationImage}><summary className="cursor-pointer text-sm font-medium">Gambar pembahasan</summary><div className="mt-3"><ImageUpload value={explanationImage} onChange={setExplanationImage} /></div></details>
      {editing && <label className="flex items-start gap-3 rounded-xl bg-amber-50 p-4 text-xs leading-relaxed text-amber-800"><input type="checkbox" required checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-brand" /><span>Saya memahami perubahan teks, gambar, opsi, kunci, dan pembahasan berlaku di semua tryout yang memakai soal ini. {tryout ? 'Bobot hanya diubah pada tryout ini.' : 'Bobot dasar diubah di bank; bobot setiap tryout yang sudah memakai soal tetap dipertahankan.'} Riwayat dengan snapshot tetap memakai versi lama.</span></label>}
    </fieldset>{(validation || error) && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{validation || error}</p>}<DialogFooter><Button type="button" variant="secondary" disabled={pending} onClick={onClose}>Batal</Button><Button type="submit" disabled={pending || (editing && !confirmed)}>{pending ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : duplicate ? 'Simpan Duplikat' : 'Tambah Soal'}</Button></DialogFooter></form>
  </DialogContent></Dialog>;
}
