'use client';

import { usePackageTryouts } from '@/hooks/useTryoutQueries';
import { accessDurationLabel } from '@/lib/packageAccess';
import type { Package } from '@/lib/types';
import { Modal } from '@/components/ui';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/shadcn/tabs';
import PackageGroups from './PackageGroups';

export default function PackageDetails({ pkg, onClose, showGroups = false }: { pkg: Package; onClose: () => void; showGroups?: boolean }) {
  const query = usePackageTryouts(pkg.id);
  return <Modal open title={pkg.name} onClose={onClose} width={720}>
    <Tabs defaultValue="information">
      <TabsList aria-label="Detail paket" className="mb-5 h-auto flex-wrap rounded-xl bg-gray-100 p-1">
        <TabsTrigger value="information">Informasi Paket</TabsTrigger>
        <TabsTrigger value="tryouts">Daftar Tryout</TabsTrigger>
      </TabsList>
      <TabsContent value="information" className="space-y-4">
        <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">{pkg.description || 'Deskripsi paket belum tersedia.'}</p>
        {!pkg.isTrial && <p className="text-sm font-semibold text-brand">Masa akses {accessDurationLabel(pkg.accessDurationMonths)}</p>}
        {!!pkg.benefits?.length && <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-slate-700">{pkg.benefits.map((benefit, index) => <li key={index}>{benefit}</li>)}</ul>}
        {pkg.includesVideoPembelajaran && <p className="rounded-xl bg-blue-50 p-3 text-sm text-brand">Termasuk akses video pembelajaran.</p>}
        {showGroups && <PackageGroups packageId={pkg.id} />}
      </TabsContent>
      <TabsContent value="tryouts">
        {query.isPending ? <p role="status" className="text-sm text-slate-500">Memuat daftar tryout...</p> : query.isError ? <div role="alert" className="text-sm text-red-700">Gagal memuat tryout. <button type="button" onClick={() => void query.refetch()} className="min-h-11 rounded px-2 underline">Coba lagi</button></div> : query.data?.length ?
          <ul className="space-y-3">{query.data.map((tryout) => <li key={tryout.id} className="rounded-xl bg-gray-50 p-4">
            <p className="text-xs font-semibold text-brand">{tryout.type ?? 'SKD'}{tryout.positionName ? ` · ${tryout.positionName}` : ''}</p>
            <h3 className="mt-1 text-sm font-semibold text-slate-900">{tryout.name}</h3>
            <p className="mt-1 text-xs text-slate-600">{tryout._questionCount ?? 0} soal · {tryout.durationMin} menit</p>
          </li>)}</ul> : <p className="text-sm text-slate-500">Paket ini belum memiliki tryout.</p>}
        <p className="mt-4 text-xs leading-6 text-slate-500">Mulai tryout melalui menu Tryout setelah akses paket aktif.</p>
      </TabsContent>
    </Tabs>
  </Modal>;
}
