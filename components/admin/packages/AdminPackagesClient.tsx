'use client';

import { useState } from 'react';
import { BookOpen, CalendarDays, Check, ClipboardList, Clock3, Package as PackageIcon, Pencil, Plus, Search, Trash2, Video } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/shadcn/badge';
import { Button } from '@/components/shadcn/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/shadcn/card';
import { Input } from '@/components/shadcn/input';
import { Skeleton } from '@/components/shadcn/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/shadcn/dialog';
import { useAdminPackageContents, useDeletePackage, usePackages } from '@/hooks/useTryoutQueries';
import { getEntityStatus, type EntityStatus } from '@/lib/availability';
import { accessDurationLabel } from '@/lib/packageAccess';
import type { Package } from '@/lib/types';
import PackageForm from './PackageForm';
import PackageTryoutDialog from './PackageTryoutDialog';
import PackageSelect from './PackageSelect';
import PackageContentBadges from './PackageContentBadges';

const statuses: Record<EntityStatus, { label: string; color: string }> = {
  active: { label: 'Aktif', color: 'bg-emerald-50 text-emerald-700' },
  scheduled: { label: 'Terjadwal', color: 'bg-blue-50 text-blue-700' },
  expired: { label: 'Kedaluwarsa', color: 'bg-slate-100 text-slate-500' },
  inactive: { label: 'Tidak Aktif', color: 'bg-amber-50 text-amber-700' },
};
const surface = 'rounded-2xl bg-white shadow-none ring-0';

function salesPeriod(pkg: Package) {
  const format = (date: string) => new Date(date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  if (pkg.startDate && pkg.endDate) return `${format(pkg.startDate)} – ${format(pkg.endDate)}`;
  if (pkg.startDate) return `Mulai ${format(pkg.startDate)}`;
  if (pkg.endDate) return `Sampai ${format(pkg.endDate)}`;
  return 'Periode penjualan belum diatur';
}

function DeletePackageDialog({ pkg, onClose }: { pkg: Package; onClose: () => void }) {
  const mutation = useDeletePackage();
  return <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}>
    <DialogContent overlayClassName="bg-black/40 backdrop-blur-none supports-backdrop-filter:backdrop-blur-none" className="rounded-2xl ring-0" showCloseButton={!mutation.isPending}>
      <DialogHeader><DialogTitle>Hapus Paket?</DialogTitle><DialogDescription>Paket “{pkg.name}” akan dihapus dari daftar dan akses peserta melalui paket ini akan dihentikan, termasuk peserta yang sudah membeli. Riwayat pembayaran dan pembelian tetap tersimpan. Tryout dan soal tidak ikut dihapus.</DialogDescription></DialogHeader>
      {mutation.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{mutation.error.message}</p>}
      <DialogFooter><Button variant="secondary" disabled={mutation.isPending} onClick={onClose}>Batal</Button><Button variant="destructive" disabled={mutation.isPending} onClick={() => mutation.mutate(pkg.id, { onSuccess: () => { toast.success('Paket berhasil dihapus'); onClose(); } })}>{mutation.isPending ? 'Menghapus...' : 'Hapus Paket'}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}

export default function AdminPackagesClient() {
  const query = usePackages();
  const contents = useAdminPackageContents();
  const packages = query.data ?? [];
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [content, setContent] = useState('all');
  const [form, setForm] = useState<Package | 'create' | null>(null);
  const [selectedPackage, setSelectedPackage] = useState<Package | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Package | null>(null);
  const filtered = packages.filter((pkg) => {
    const matchesSearch = `${pkg.name} ${pkg.description}`.toLocaleLowerCase('id-ID').includes(search.trim().toLocaleLowerCase('id-ID'));
    const matchesContent = content === 'all' || (content === 'video' ? pkg.includesVideoPembelajaran : (pkg.tryoutCount ?? 0) > 0);
    return matchesSearch && matchesContent && (status === 'all' || getEntityStatus(pkg) === status);
  });
  const statistics = [
    { label: 'Total Paket', value: packages.length, icon: PackageIcon, color: 'bg-brand text-white' },
    { label: 'Paket Aktif', value: packages.filter((pkg) => getEntityStatus(pkg) === 'active').length, icon: BookOpen, color: 'bg-emerald-600 text-white' },
    { label: 'Dengan Video', value: packages.filter((pkg) => pkg.includesVideoPembelajaran).length, icon: Video, color: 'bg-blue-600 text-white' },
  ];

  function resetFilters() { setSearch(''); setStatus('all'); setContent('all'); }

  return (
    <div data-ui="admin-packages" className="mx-auto w-full max-w-[1440px] space-y-6 text-slate-900">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div><p className="mb-2 text-sm text-slate-500">Produk & akses belajar</p><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Kelola Paket</h1><p className="mt-2 text-sm leading-relaxed text-slate-500">Susun paket tryout dan video pembelajaran untuk peserta.</p></div>
        <Button size="lg" className="rounded-xl bg-brand px-4 text-white hover:bg-brand-secondary" onClick={() => setForm('create')}><Plus aria-hidden="true" />Tambah Paket</Button>
      </header>

      <div className="grid gap-3 sm:grid-cols-3" aria-label="Ringkasan paket">
        {statistics.map(({ label, value, icon: Icon, color }) => <Card key={label} className={surface}><CardContent className="flex-row items-center gap-4"><span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${color}`}><Icon aria-hidden="true" className="size-5" /></span><div><p className="text-sm text-slate-500">{label}</p>{query.isPending ? <Skeleton className="mt-2 h-7 w-12" /> : <p className="mt-1 text-2xl font-semibold tabular-nums">{query.data ? value : '—'}</p>}</div></CardContent></Card>)}
      </div>

      <section aria-label="Daftar paket" className="space-y-4">
        <div className="flex flex-col gap-3 bg-transparent lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1"><Search aria-hidden="true" className="absolute top-3 left-3 size-4 text-slate-400" /><Input aria-label="Cari paket" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama atau deskripsi paket..." className="h-10 rounded-xl border-0 bg-white pl-10 shadow-none" /></div>
          <div className="flex flex-wrap gap-2">
            <div className="min-w-0 flex-1 lg:w-44"><PackageSelect className="bg-white" label="Filter status paket" value={status} onChange={setStatus} options={[{ value: 'all', label: 'Semua status' }, ...Object.entries(statuses).map(([value, item]) => ({ value, label: item.label }))]} /></div>
            <div className="min-w-0 flex-1 lg:w-44"><PackageSelect className="bg-white" label="Filter isi paket" value={content} onChange={setContent} options={[{ value: 'all', label: 'Semua isi' }, { value: 'tryout', label: 'Dengan tryout' }, { value: 'video', label: 'Dengan video' }]} /></div>
          </div>
        </div>
        {query.isError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-700"><p>{query.data ? 'Pembaruan gagal. Menampilkan data paket terakhir.' : 'Paket belum berhasil dimuat.'}</p><Button variant="ghost" disabled={query.isFetching} onClick={() => void query.refetch()}>Coba Lagi</Button></div>}
        {contents.isError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-700"><p>{contents.data ? 'Jenis konten belum berhasil diperbarui. Menampilkan data terakhir.' : 'Jenis konten paket belum berhasil dimuat.'}</p><Button variant="ghost" disabled={contents.isFetching} onClick={() => void contents.refetch()}>Coba Lagi</Button></div>}
        <p role="status" className="text-xs text-slate-500">{query.isPending ? 'Memuat paket...' : query.data ? `Menampilkan ${filtered.length} dari ${packages.length} paket` : 'Data paket belum tersedia'}</p>
        {query.isPending ? <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((id) => <Skeleton key={id} className="h-80 rounded-2xl" />)}</div> : query.data && filtered.length === 0 ? (
          <Card className={surface}><CardContent className="items-center py-10 text-center"><span className="mb-2 flex size-14 items-center justify-center rounded-2xl bg-brand/5 text-brand"><PackageIcon aria-hidden="true" className="size-7" /></span><h2 className="text-base font-semibold">{packages.length ? 'Paket tidak ditemukan' : 'Mulai susun paket pertamamu'}</h2><p className="max-w-sm text-sm leading-relaxed text-slate-500">{packages.length ? 'Coba kata kunci lain atau ubah filter yang dipilih.' : 'Gabungkan tryout dan akses video dalam paket belajar untuk peserta.'}</p><Button variant="secondary" onClick={packages.length ? resetFilters : () => setForm('create')}>{packages.length ? 'Reset Filter' : 'Tambah Paket'}</Button></CardContent></Card>
        ) : <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">{filtered.map((pkg) => {
          const itemStatus = statuses[getEntityStatus(pkg)];
          return <Card key={pkg.id} className={`${surface} h-full min-w-0`}>
            <CardHeader className="gap-4"><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/5 text-brand"><PackageIcon aria-hidden="true" className="size-5" /></span><div className="min-w-0"><PackageContentBadges summary={contents.data?.[pkg.id]} pending={contents.isPending} /></div></div><div className="flex shrink-0 flex-col items-end gap-1.5">{pkg.isTrial && <Badge className="border-0 bg-amber-50 text-amber-700">Trial</Badge>}<Badge className={`border-0 ${itemStatus.color}`}>{itemStatus.label}</Badge></div></div><div><h2 className="text-lg font-semibold break-words">{pkg.name}</h2><p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-500">{pkg.description || 'Belum ada deskripsi paket.'}</p></div><p className="text-2xl font-semibold tracking-tight">{pkg.price === 0 ? 'Gratis' : `Rp ${pkg.price.toLocaleString('id-ID')}`}</p></CardHeader>
            <CardContent className="flex-1 gap-4"><div className="flex flex-wrap gap-2"><span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs text-slate-600"><ClipboardList aria-hidden="true" className="size-3.5" />{pkg.tryoutCount ?? 0} tryout</span>{pkg.includesVideoPembelajaran && <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs text-blue-700"><Video aria-hidden="true" className="size-3.5" />Video Pembelajaran</span>}</div><div className="space-y-2 text-xs leading-relaxed text-slate-500"><p className="flex items-start gap-2"><Clock3 aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />Akses {accessDurationLabel(pkg.accessDurationMonths)} sejak verifikasi</p><p className="flex items-start gap-2"><CalendarDays aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />{salesPeriod(pkg)}</p></div>{!!pkg.benefits?.length && <ul className="space-y-2">{pkg.benefits.slice(0, 3).map((benefit, index) => <li key={index} className="flex items-start gap-2 text-xs leading-relaxed text-slate-600"><Check aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-emerald-600" /><span className="break-words">{benefit}</span></li>)}{pkg.benefits.length > 3 && <li className="text-xs text-slate-400">+{pkg.benefits.length - 3} benefit lainnya</li>}</ul>}</CardContent>
            <CardFooter className="flex-wrap gap-2"><Button variant="secondary" className="flex-1 rounded-xl" aria-label={`Edit ${pkg.name}`} onClick={() => setForm(pkg)}><Pencil aria-hidden="true" />Edit</Button><Button variant="secondary" className="flex-1 rounded-xl" aria-label={`Konten ${pkg.name}`} onClick={() => setSelectedPackage(pkg)}><ClipboardList aria-hidden="true" />Konten</Button><Button variant="destructive" className="rounded-xl" aria-label={`Hapus ${pkg.name}`} onClick={() => setDeleteTarget(pkg)}><Trash2 aria-hidden="true" />Hapus</Button></CardFooter>
          </Card>;
        })}</div>}
      </section>
      {form && <PackageForm pkg={form === 'create' ? undefined : form} onClose={() => setForm(null)} />}
      {selectedPackage && <PackageTryoutDialog pkg={selectedPackage} onClose={() => setSelectedPackage(null)} />}
      {deleteTarget && <DeletePackageDialog pkg={deleteTarget} onClose={() => setDeleteTarget(null)} />}
    </div>
  );
}
