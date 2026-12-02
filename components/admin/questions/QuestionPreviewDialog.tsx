'use client';

import Image from 'next/image';
import { CircleCheck } from 'lucide-react';
import { Badge } from '@/components/shadcn/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/shadcn/dialog';
import { getScore } from '@/lib/scoring';
import type { CatalogQuestion } from '@/lib/adminQuestionCatalog';

export default function QuestionPreviewDialog({ question, onClose }: { question: CatalogQuestion; onClose: () => void }) {
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent overlayClassName="bg-black/40 backdrop-blur-none supports-backdrop-filter:backdrop-blur-none" className="max-h-[90dvh] overflow-y-auto rounded-2xl ring-0 sm:max-w-3xl">
      <DialogHeader><DialogTitle>Detail Soal #{question.id}</DialogTitle><DialogDescription>{question.topicName || 'Topik belum ditentukan'} · Bobot dasar bank soal</DialogDescription></DialogHeader>
      <div className="flex flex-wrap gap-2">{(question.usages ?? ['SKD']).map((usage) => <Badge key={usage} className={`border-0 ${usage === 'SKB' ? 'bg-violet-50 text-violet-700' : 'bg-blue-50 text-blue-700'}`}>{usage}</Badge>)}{question.category !== 'SKB' && <Badge className="border-0 bg-slate-100 text-slate-600">{question.category}</Badge>}</div>
      <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{question.question || 'Soal berupa gambar'}</p>
      {question.questionImage && <Image src={question.questionImage} alt={`Gambar soal #${question.id}`} width={640} height={360} className="h-auto max-h-80 w-auto max-w-full rounded-xl object-contain" />}
      <ul aria-label="Pilihan jawaban" className="space-y-2">{question.options.map((option, index) => {
        const correct = question.correctAnswer === index;
        return <li key={option.id} className={`rounded-xl p-3 text-sm ${correct ? 'bg-emerald-50 text-emerald-900' : 'bg-slate-50 text-slate-700'}`}>
          <div className="flex flex-wrap items-start justify-between gap-2"><div className="flex min-w-0 flex-1 gap-2">{correct && <><CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-600" /><span className="sr-only">Kunci jawaban:</span></>}<p className="min-w-0 whitespace-pre-wrap break-words"><strong>{String.fromCharCode(65 + index)}.</strong> {option.optionText}</p></div><span className="text-xs text-violet-700">Bobot dasar {getScore(question, index)}</span></div>
          {option.optionImage && <Image src={option.optionImage} alt={`Gambar pilihan ${String.fromCharCode(65 + index)}`} width={320} height={180} className="mt-2 h-auto max-h-48 w-auto max-w-full rounded-lg object-contain" />}
        </li>;
      })}</ul>
      <div className="space-y-3 rounded-xl bg-slate-50 p-4"><h3 className="text-sm font-semibold">Pembahasan</h3><p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{question.explanation || 'Belum ada pembahasan teks.'}</p>{question.explanationImage && <Image src={question.explanationImage} alt="Gambar pembahasan" width={640} height={360} className="h-auto max-h-80 w-auto max-w-full rounded-xl object-contain" />}</div>
    </DialogContent>
  </Dialog>;
}
