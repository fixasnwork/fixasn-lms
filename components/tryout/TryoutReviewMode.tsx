"use client";

import type { Question } from "@/lib/types";
import { useState } from "react";
import Link from "next/link";
import { reportTopicKey } from "@/lib/tryoutReport";
import ReviewQuestionPlayer from "./ReviewQuestionPlayer";

export default function TryoutReviewMode({
  questions,
  answers,
  name,
  scores,
  raguRaguFlags = {},
  topicFilter,
  reportHref,
  onBack,
  onRetry,
}: {
  questions: Question[];
  answers: Record<number, number>;
  name: string;
  scores: { twk: number; tiu: number; tkp: number; total?: number };
  raguRaguFlags?: Record<number, boolean>;
  topicFilter?: string;
  reportHref?: string;
  onBack: () => void;
  onRetry: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const visibleIndices = questions.flatMap((question, index) => !topicFilter || reportTopicKey(question) === topicFilter ? [index] : []);
  const activeIndex = visibleIndices.includes(idx) ? idx : (visibleIndices[0] ?? 0);
  const topic = topicFilter && visibleIndices.length ? questions[visibleIndices[0]].topicName || "Belum dikelompokkan" : null;

  return (
    <div className="space-y-4">
    {reportHref && <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4">
      <p className="text-sm text-slate-600">{topicFilter ? `Pembahasan topik: ${topic ?? "tidak ditemukan"} · ${visibleIndices.length} soal` : "Pelajari hasil dan tentukan fokus latihan berikutnya."}</p>
      <div className="flex flex-wrap gap-2">
        {topicFilter && <Link href={reportHref.replace(/\/raport$/, "")} className="inline-flex min-h-11 items-center rounded-lg bg-slate-100 px-3 text-sm font-semibold text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">Semua soal</Link>}
        <Link href={reportHref} className="inline-flex min-h-11 items-center rounded-lg bg-brand/5 px-3 text-sm font-semibold text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">Lihat Raport</Link>
      </div>
    </div>}
    {topicFilter && !visibleIndices.length ? <p role="status" className="rounded-2xl bg-white p-6 text-sm text-slate-600">Tidak ada soal yang sesuai dengan topik ini.</p> : <ReviewQuestionPlayer
      questions={questions}
      answers={answers}
      name={name}
      scores={scores}
      raguRaguFlags={raguRaguFlags}
      index={activeIndex}
      visibleIndices={visibleIndices}
      onSelect={setIdx}
      onBack={onBack}
      onRetry={onRetry}
    />}
    </div>
  );
}
