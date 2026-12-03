"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, ChartNoAxesCombined, ChevronDown, Target } from "lucide-react";
import type { AttemptWithTryout } from "@/hooks/useTryoutQueries";
import { getTryoutReport, reportDuration, type ReportGroup, type ReportStatus } from "@/lib/tryoutReport";
import { getAttemptStatistics } from "@/lib/tryoutResult";
import { evaluatePassingGrade } from "@/lib/passingGrade";
import PassingGradeStatus from "./PassingGradeStatus";
import ReportShareDialog from "./ReportShareDialog";

const surface = "rounded-2xl bg-white p-4 sm:p-6";
const action = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const categoryColors: Record<ReportGroup["category"], string> = {
  TWK: "bg-blue-700 text-white",
  TIU: "bg-violet-700 text-white",
  TKP: "bg-amber-400 text-amber-950",
  SKB: "bg-brand text-white",
};

function CategoryBadge({ category }: { category: ReportGroup["category"] }) {
  return <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${categoryColors[category]}`}>{category}</span>;
}

const tones: Record<ReportStatus, { label: string; pill: string; bar: string }> = {
  priority: { label: "Prioritas", pill: "bg-red-50 text-red-800", bar: "bg-red-600" },
  practice: { label: "Perlu latihan", pill: "bg-amber-50 text-amber-900", bar: "bg-amber-500" },
  strong: { label: "Capaian baik", pill: "bg-emerald-50 text-emerald-800", bar: "bg-emerald-600" },
  insufficient: { label: "Data belum lengkap", pill: "bg-slate-100 text-slate-600", bar: "bg-slate-400" },
};

function Capaian({ entry, threshold, score = entry.score, showScore = true }: { entry: ReportGroup; threshold?: number; score?: number; showScore?: boolean }) {
  const percentage = entry.percentage == null ? null : Math.round(score / entry.maxScore * 100);
  const difference = threshold == null ? null : score - threshold;
  const markerPosition = threshold != null && entry.maxScore > 0 && threshold <= entry.maxScore ? threshold / entry.maxScore * 100 : null;
  return <div className="min-w-0">
    {showScore && <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      <span className="font-semibold tabular-nums text-slate-900">{percentage == null ? "—" : `${percentage}%`}</span>
      <span className="text-slate-500">{score} / {entry.maxScore} poin</span>
    </div>}
    <div role="meter" aria-label={`Capaian poin ${entry.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0, Math.min(100, percentage ?? 0))} aria-valuetext={percentage == null ? "Data belum lengkap" : `${score} dari ${entry.maxScore} poin${threshold == null ? '' : `, batas ${threshold}, selisih ${difference! >= 0 ? '+' : ''}${difference}`}`} className="relative mt-2 h-1 rounded-full bg-slate-200">
      <div className={`h-full rounded-full ${threshold == null ? tones[entry.status].bar : 'bg-brand'}`} style={{ width: `${Math.max(0, Math.min(100, percentage ?? 0))}%` }} />
      {markerPosition != null && <span aria-hidden="true" className="absolute top-1/2 h-3 w-0.5 -translate-x-1/2 -translate-y-1/2 bg-amber-500" style={{ left: `${markerPosition}%` }} />}
    </div>
    {difference != null && <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs tabular-nums"><span className="text-slate-600">Batas {threshold}</span><span className={`font-semibold ${difference >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>Selisih {difference >= 0 ? '+' : ''}{difference}</span></div>}
  </div>;
}

function Status({ entry }: { entry: ReportGroup }) {
  const tone = tones[entry.status];
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${tone.pill}`}>{tone.label}</span>;
}

function ScoreStamp({ passed, target, compact = false }: { passed: boolean; target: boolean; compact?: boolean }) {
  return <div className={`absolute -rotate-8 border-current ${compact ? 'right-3 top-4 border-2 p-0.5' : 'right-4 top-5 border-[3px] p-1 sm:right-6'} ${passed ? 'text-emerald-700' : 'text-red-700'}`}>
    <div className={`border border-current text-center ${compact ? 'px-2 py-1' : 'px-3 py-1.5'}`}>
      <p className={`${compact ? passed ? 'text-base' : 'text-[10px]' : passed ? 'text-2xl' : 'text-sm sm:text-base'} font-extrabold leading-none tracking-[0.12em]`}>{target ? passed ? 'TERCAPAI' : 'BELUM TERCAPAI' : passed ? 'LOLOS' : 'BELUM LOLOS'}</p>
      <p className={`${compact ? 'mt-1 text-[7px]' : 'mt-1.5 text-[9px]'} font-semibold leading-none tracking-[0.2em]`}>{target ? 'TARGET SKOR' : 'PASSING GRADE'}</p>
    </div>
  </div>;
}

export default function TryoutReport({ attempt, tryout }: AttemptWithTryout) {
  const [filter, setFilter] = useState<"all" | "attention">("all");
  const [sort, setSort] = useState<"weakest" | "name">("weakest");
  const report = getTryoutReport(tryout.questions, attempt.answers);
  const statistics = getAttemptStatistics(tryout.questions, attempt.answers);
  const passingGrade = evaluatePassingGrade(tryout, attempt);
  const base = `/tryout/${attempt.id}`;
  const reviewHref = (entry: ReportGroup) => `${base}?${new URLSearchParams({ topic: entry.key })}`;
  const topics = report.topics.filter((entry) => filter === "all" || entry.status === "priority" || entry.status === "practice");
  const compare = (a: ReportGroup, b: ReportGroup) => sort === "name" ? a.name.localeCompare(b.name, "id") : (a.percentage ?? 101) - (b.percentage ?? 101) || a.name.localeCompare(b.name, "id");
  topics.sort(compare);
  const categories = report.categories.filter((category) => topics.some((topic) => topic.category === category.category)).sort(compare);
  const suggestions = report.topics.filter((entry) => entry.percentage != null && entry.percentage < 75 && entry.indices.length >= 5)
    .sort((a, b) => a.percentage! - b.percentage! || b.indices.length - a.indices.length).slice(0, 3);
  const date = attempt.finishedAt ? new Date(attempt.finishedAt).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" }) : "";

  return <div className="mx-auto w-full max-w-6xl space-y-5 pb-6">
    <header className={`${surface} flex flex-wrap items-center justify-between gap-4`}>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-brand-secondary">Raport tryout · {tryout.type ?? "SKD"}</p>
        <h1 className="mt-2 wrap-break-word text-xl font-semibold text-slate-900 sm:text-2xl">{tryout.name}</h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-500">{date} WIB{tryout.positionName ? ` · ${tryout.positionName}` : ""}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <ReportShareDialog attempt={attempt} tryout={tryout} />
        <Link href="/tryout" className={`${action} bg-slate-100 text-slate-700 hover:bg-slate-200`}><ArrowLeft aria-hidden="true" className="size-4" />Daftar tryout</Link>
        <Link href={base} className={`${action} bg-brand text-white hover:bg-brand-dark`}><BookOpen aria-hidden="true" className="size-4" />Pembahasan</Link>
      </div>
    </header>

    <dl aria-label="Ringkasan raport" className={`grid gap-3 sm:grid-cols-2 ${report.categories.length > 1 ? "xl:grid-cols-5" : ""}`}>
      <div className={`relative min-w-0 rounded-2xl bg-white p-5 sm:col-span-2 sm:p-6 ${report.categories.length > 1 ? 'xl:col-span-2' : 'lg:col-span-1'}`}>
        <dt className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-600">Total skor<span aria-hidden="true" className="mt-1 block h-0.5 w-8 rounded-full bg-amber-400" /></dt>
        {passingGrade.overall != null && <dd><ScoreStamp passed={passingGrade.overall} target={passingGrade.policy.type === 'SKB'} /></dd>}
        <dd className="mt-9 flex min-w-0 flex-wrap items-baseline gap-x-2 text-brand">
          <span className="text-[clamp(4.5rem,9vw,7.5rem)] font-extrabold leading-none tracking-tight tabular-nums">{attempt.totalScore}</span>
          {!tryout.passingGradeUsesCurrentQuestions && <span className="text-2xl font-semibold tabular-nums text-slate-600">/{report.maxScore}</span>}
        </dd>
        <dd className="mt-3 space-y-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
          <p>{report.answered} dari {tryout.questions.length} soal dijawab <span aria-hidden="true">·</span> <span>{reportDuration(tryout.durationMin, attempt.timeLeftSeconds)}</span></p>
          {report.unscored > 0 && <p>Sebagian bobot belum tersedia.</p>}
        </dd>
      </div>
      {report.categories.map((entry) => {
        const counts = statistics[entry.category];
        const grade = passingGrade.categories[entry.category];
        const savedScore = entry.category === 'SKB' ? attempt.totalScore : entry.category === 'TWK' ? attempt.twkScore : entry.category === 'TIU' ? attempt.tiuScore : attempt.tkpScore;
        return <div key={entry.key} className={`${surface} relative min-w-0`}>
          <dt><CategoryBadge category={entry.category} /></dt>
          {grade && <dd><ScoreStamp passed={grade.passed} target={entry.category === 'SKB'} compact /></dd>}
          <dd className="mt-7 text-3xl font-semibold tabular-nums text-slate-900">{savedScore}{!tryout.passingGradeUsesCurrentQuestions && <span className="ml-1 text-sm font-normal text-slate-500">/ {entry.maxScore}</span>}</dd>
          <dd className="mt-3">
            {grade && <div className="mb-4"><Capaian entry={entry} threshold={grade.threshold} score={savedScore} showScore={false} /></div>}
            <dl aria-label={`Rincian jawaban ${entry.category}`} className={`grid gap-2 text-xs ${entry.category === "TKP" ? "grid-cols-2" : "grid-cols-3"}`}>
              {[
                ...(entry.category === "TKP" ? [
                  { label: "Terjawab", value: entry.answered, tone: "text-emerald-700" },
                ] : [
                  { label: "Benar", value: counts.correct, tone: "text-emerald-700" },
                  { label: "Salah", value: counts.wrong, tone: "text-red-700" },
                ]),
                { label: "Kosong", value: counts.empty, tone: "text-slate-500" },
              ].map(({ label, value, tone }) => <div key={label} className={tone}><dt className="leading-relaxed">{label}</dt><dd className="mt-1 text-base font-semibold tabular-nums">{value}</dd></div>)}
            </dl>
            {counts.ungraded > 0 && <p className="mt-2 text-xs text-slate-500">{counts.ungraded} jawaban belum dapat dinilai.</p>}
          </dd>
        </div>;
      })}
    </dl>
    <div className="px-1"><PassingGradeStatus result={passingGrade} showBadge={false} /></div>

    <section aria-labelledby="report-topics" className={surface}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h2 id="report-topics" className="flex items-center gap-2 font-semibold text-slate-900"><ChartNoAxesCombined aria-hidden="true" className="size-5 text-brand-secondary" />Rincian kategori dan topik</h2><p className="mt-2 text-xs text-slate-500">Buka kategori untuk melihat capaian setiap topik di dalamnya.</p></div>
        <label className="flex items-center gap-2 text-xs text-slate-600">Urutan<select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} className="min-h-11 max-w-full rounded-lg bg-slate-100 px-3 text-sm text-slate-700 focus-visible:outline-2 focus-visible:outline-brand"><option value="weakest">Terlemah dahulu</option><option value="name">Nama kategori / topik</option></select></label>
      </div>
      <div role="group" aria-label="Filter topik" className="my-4 flex flex-wrap gap-2">
        {([['all', 'Semua'], ['attention', 'Perlu perhatian']] as const).map(([value, label]) => <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)} className={`${action} ${filter === value ? "bg-brand text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>{label}</button>)}
      </div>
      <div aria-hidden="true" className="mb-3 hidden grid-cols-[minmax(0,1fr)_minmax(8rem,12rem)_9rem_10rem] gap-4 px-4 text-xs font-semibold text-slate-500 lg:grid"><span>Kategori / topik</span><span>Capaian poin</span><span>Status</span><span /></div>
      <div className="space-y-3">
        {categories.map((category) => {
          const children = topics.filter((topic) => topic.category === category.category);
          return <details key={`${filter}-${sort}-${category.key}`} open={filter === "attention" || categories.length === 1 || children.some((topic) => topic.status === "priority" || topic.status === "practice")} className="group rounded-xl bg-slate-50 p-3 sm:p-4">
            <summary className="grid cursor-pointer list-none items-center gap-3 rounded-xl bg-brand/10 p-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand lg:grid-cols-[minmax(0,1fr)_minmax(8rem,12rem)_9rem_10rem] lg:gap-4 [&::-webkit-details-marker]:hidden">
              <div className="min-w-0">
                <div className="flex min-w-0 items-center gap-2"><ChevronDown aria-hidden="true" className="size-4 shrink-0 text-brand transition-transform group-open:rotate-180" /><div className="min-w-0"><h3><CategoryBadge category={category.category} /></h3><p className="mt-1 text-xs text-slate-500">{category.indices.length} soal · {category.empty} kosong</p></div></div>
              </div>
              <Capaian entry={category} threshold={passingGrade.categories[category.category]?.threshold} score={category.category === 'SKB' ? attempt.totalScore : category.category === 'TWK' ? attempt.twkScore : category.category === 'TIU' ? attempt.tiuScore : attempt.tkpScore} />
              <div><Status entry={category} /></div><span className="text-xs text-slate-500">{children.length} topik{filter === "attention" ? " perlu perhatian" : ""}</span>
            </summary>
            <ul aria-label={`Topik ${category.name}`} className="mt-3 space-y-2 sm:ml-6">
              {children.map((entry) => <li key={entry.key} className="rounded-xl bg-white p-3 sm:p-4">
                <div className="grid items-center gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(8rem,12rem)_9rem_10rem] lg:gap-4">
                  <div className="min-w-0"><h4 className="wrap-break-word text-sm font-semibold text-slate-900">{entry.name}</h4><p className="mt-1 text-xs text-slate-500">{entry.indices.length} soal · {entry.answered} terjawab · {entry.empty} kosong</p></div>
                  <Capaian entry={entry} /><div><Status entry={entry} /></div>
                  <Link href={reviewHref(entry)} className={`${action} bg-brand/5 text-brand hover:bg-brand/10`} aria-label={`Lihat pembahasan ${entry.category} ${entry.name}`}>Pembahasan<ArrowRight aria-hidden="true" className="size-4 shrink-0" /></Link>
                </div>
                {entry.indices.length < 5 && <p className="mt-3 text-xs leading-relaxed text-slate-500">Sampel terbatas; capaian ini belum cukup untuk menyimpulkan penguasaan topik.</p>}
                {entry.unscored > 0 && <p className="mt-3 text-xs leading-relaxed text-slate-500">{entry.unscored} soal belum memiliki poin maksimal yang dapat dianalisis.</p>}
              </li>)}
            </ul>
          </details>;
        })}
      </div>
      {!topics.length && <p role="status" className="rounded-xl bg-slate-50 p-5 text-sm text-slate-600">{filter === "attention" ? "Tidak ada topik dengan capaian di bawah 75%." : "Data topik belum tersedia."}</p>}
      <p className="mt-4 text-xs leading-relaxed text-slate-500">Capaian kategori mencakup seluruh topiknya. Persentase dihitung dari poin yang diperoleh terhadap poin maksimal; TKP mengikuti bobot setiap pilihan.</p>
      <p className="mt-4 text-xs leading-relaxed text-slate-500">Prioritas: &lt;50% · Perlu latihan: 50–74% · Capaian baik: ≥75%. Penanda ini adalah panduan belajar, bukan status kelulusan.</p>
    </section>

    <section aria-labelledby="report-suggestions" className={surface}>
      <h2 id="report-suggestions" className="flex items-center gap-2 font-semibold text-slate-900"><Target aria-hidden="true" className="size-5 text-brand-secondary" />Fokus belajar berikutnya</h2>
      <p className="mt-2 text-xs leading-relaxed text-slate-500">Berdasarkan capaian topik pada pengerjaan ini, dengan sedikitnya 5 soal per topik.</p>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {suggestions.map((entry) => <article key={entry.key} className="rounded-xl bg-brand/5 p-4"><CategoryBadge category={entry.category} /><h3 className="mt-2 text-sm font-semibold text-slate-900">Pelajari kembali {entry.name}</h3><p className="mt-2 text-xs leading-relaxed text-slate-600">Capaianmu {entry.percentage}% dari {entry.indices.length} soal.{entry.empty > 0 ? ` Ada ${entry.empty} soal yang belum dijawab.` : " Tinjau jawaban yang belum memperoleh poin maksimal."} Baca pembahasan untuk menentukan materi yang perlu diulang.</p><Link href={reviewHref(entry)} className={`${action} mt-3 bg-white text-brand hover:bg-blue-50`}>Pelajari pembahasan<ArrowRight aria-hidden="true" className="size-4" /></Link></article>)}
      </div>
      {!suggestions.length && <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-600">{report.topics.some((entry) => entry.percentage != null && entry.percentage < 75) ? "Topik yang perlu latihan masih memiliki sampel di bawah 5 soal. Gunakan rincian topik sebagai petunjuk awal dan tambah latihan untuk mendapat gambaran yang lebih lengkap." : report.unscored > 0 || !report.topics.length ? "Data yang dapat dianalisis belum cukup untuk membuat saran belajar." : "Capaian topik pada pengerjaan ini sudah baik. Pertahankan latihan dan tinjau kembali soal yang belum mendapat poin maksimal."}</p>}
    </section>
  </div>;
}
