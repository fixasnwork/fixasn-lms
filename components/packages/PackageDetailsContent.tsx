'use client';

import { Check, ClipboardList, Clock3, FileText } from 'lucide-react';
import { usePackageTryouts } from '@/hooks/useTryoutQueries';
import { accessDurationLabel } from '@/lib/packageAccess';
import type { Package } from '@/lib/types';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/shadcn/tabs';
import PackageGroups from './PackageGroups';

const tabClassName = 'min-h-11 rounded-xl border-0 px-3 py-3 text-sm font-semibold text-brand hover:text-brand-dark data-active:bg-brand data-active:text-white group-data-[variant=default]/tabs-list:data-active:shadow-none sm:px-5';

export default function PackageDetailsContent({ pkg, showGroups = false }: { pkg: Package; showGroups?: boolean }) {
  const query = usePackageTryouts(pkg.id);
  const tryoutCount = query.data?.length ?? pkg.tryoutCount;
  const benefits = [
    ...(pkg.benefits ?? []),
    ...(!pkg.isTrial ? [`Masa akses ${accessDurationLabel(pkg.accessDurationMonths)}`] : []),
    ...(pkg.includesVideoPembelajaran ? ['Akses video pembelajaran'] : []),
  ];

  return <div className="@container min-w-0">
    <Tabs defaultValue="information" className="gap-6 sm:gap-8">
      <TabsList aria-label="Detail paket" className="h-auto! max-w-full rounded-2xl bg-muted p-1">
        <TabsTrigger value="information" className={tabClassName}>Informasi</TabsTrigger>
        <TabsTrigger value="tryouts" className={`group/tryout-tab ${tabClassName}`}>
          Try Out
          {tryoutCount !== undefined && <span className="flex min-w-6 items-center justify-center rounded-full bg-brand/10 px-1.5 py-0.5 text-xs text-brand tabular-nums group-data-active/tryout-tab:bg-white/20 group-data-active/tryout-tab:text-white">{tryoutCount}</span>}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="information" className="space-y-7 sm:space-y-9">
        <section aria-label="Deskripsi paket">
          <h4 className="text-base font-semibold text-brand-dark">Deskripsi</h4>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">{pkg.description || 'Deskripsi paket belum tersedia.'}</p>
        </section>
        {benefits.length > 0 && <section aria-label="Manfaat paket">
          <h4 className="text-base font-semibold text-brand-dark">Apa saja yang kamu dapatkan?</h4>
          <ul className="mt-4 grid gap-x-8 gap-y-4 @min-[32rem]:grid-cols-2">
            {[...new Set(benefits)].map((benefit) => <li key={benefit} className="flex items-start gap-3 text-sm leading-6 text-slate-700">
              <Check aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-emerald-600" />
              <span className="min-w-0 break-words">{benefit}</span>
            </li>)}
          </ul>
        </section>}
        {showGroups && <PackageGroups packageId={pkg.id} />}
      </TabsContent>
      <TabsContent value="tryouts" className="space-y-5">
        <p className="text-sm leading-6 text-muted-foreground">Jumlah soal dan durasi mengikuti masing-masing tryout.</p>
        <div className="flex items-center gap-4">
          <h4 className="shrink-0 text-sm font-semibold tracking-wide text-brand">TRY OUT</h4>
          <span aria-hidden="true" className="h-px flex-1 bg-muted" />
          {query.isSuccess && <span className="shrink-0 rounded-full bg-brand/5 px-3 py-1 text-xs font-semibold text-brand">{query.data.length} item</span>}
        </div>
        {query.isPending ? <p role="status" className="rounded-2xl bg-muted p-5 text-sm text-muted-foreground">Memuat daftar tryout...</p> : query.isError ? <div role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">Gagal memuat tryout. <button type="button" onClick={() => void query.refetch()} className="min-h-11 rounded px-2 underline focus-visible:outline-2 focus-visible:outline-offset-2">Coba lagi</button></div> : query.data?.length ?
          <ul className="grid gap-4 @min-[32rem]:grid-cols-2">{query.data.map((tryout) => <li key={tryout.id} className="flex min-w-0 items-start gap-3 rounded-2xl bg-muted/60 p-4 sm:gap-4 sm:p-5">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand text-white"><ClipboardList aria-hidden="true" className="size-6" /></span>
            <div className="min-w-0">
              <p className="text-xs font-medium leading-5 text-primary">{tryout.type ?? 'SKD'}{tryout.positionName ? ` · ${tryout.positionName}` : ''}</p>
              <h5 className="mt-1 break-words text-sm font-semibold leading-6 text-brand-dark">{tryout.name}</h5>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs leading-5 text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><FileText aria-hidden="true" className="size-4" />{tryout._questionCount ?? tryout.questions.length} soal</span>
                <span className="inline-flex items-center gap-1.5"><Clock3 aria-hidden="true" className="size-4" />{tryout.durationMin} menit</span>
              </div>
            </div>
          </li>)}</ul> : <p className="rounded-2xl bg-muted p-5 text-sm text-muted-foreground">Paket ini belum memiliki tryout.</p>}
        <p className="text-xs leading-6 text-muted-foreground">Mulai tryout melalui menu Tryout setelah akses paket aktif.</p>
      </TabsContent>
    </Tabs>
  </div>;
}
