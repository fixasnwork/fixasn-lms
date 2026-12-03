'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft, ClipboardList, Settings2 } from 'lucide-react';
import { Button } from '@/components/shadcn/button';
import { Badge } from '@/components/shadcn/badge';
import { Skeleton } from '@/components/shadcn/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/shadcn/tabs';
import { useAllTryouts } from '@/hooks/useTryoutQueries';
import TryoutForm from './TryoutForm';
import TryoutQuestions from './TryoutQuestions';

export default function TryoutEditor({ tryoutId, initialTab = 'settings' }: { tryoutId?: number; initialTab?: 'settings' | 'soal' }) {
  const query = useAllTryouts();
  const router = useRouter();
  const [tab, setTab] = useState(initialTab);
  const tryout = query.data?.find((item) => item.id === tryoutId);
  const back = <Link href="/admin/tryouts" className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-slate-500 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2"><ArrowLeft aria-hidden="true" className="size-4" />Kembali ke Tryout</Link>;

  if (tryoutId && (query.isPending || (!tryout && query.isFetching))) return <div data-ui="admin-tryouts" className="mx-auto max-w-[1440px] space-y-5">{back}<Skeleton className="h-12 w-64" /><Skeleton className="h-96 rounded-2xl" /></div>;
  if (tryoutId && query.isError && !tryout) return <div data-ui="admin-tryouts" className="space-y-5">{back}<div role="alert" className="rounded-2xl bg-red-50 p-5 text-sm text-red-700">Tryout belum berhasil dimuat.<Button variant="ghost" onClick={() => void query.refetch()}>Coba Lagi</Button></div></div>;
  if (tryoutId && !tryout) return <div data-ui="admin-tryouts" className="space-y-5">{back}<p className="rounded-2xl bg-white p-6">Tryout tidak ditemukan atau sudah dihapus.</p></div>;

  return <div data-ui="admin-tryouts" className="mx-auto w-full max-w-[1440px] space-y-6 text-slate-900">
    <header>{back}<div className="mt-3 flex flex-wrap items-center gap-3"><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{tryout ? tryout.name : 'Tambah Tryout'}</h1>{tryout && <Badge className="border-0 bg-white text-brand">{tryout.type ?? 'SKD'}{tryout.type === 'SKB' && tryout.positionName ? ` · ${tryout.positionName}` : ''}</Badge>}</div><p className="mt-2 text-sm leading-relaxed text-slate-500">{tryout ? 'Kelola pengaturan dan soal tryout dalam satu tempat.' : 'Simpan pengaturan tryout terlebih dahulu, lalu tambahkan soal.'}</p></header>
    <Tabs value={tab} onValueChange={(value) => setTab(value as 'settings' | 'soal')} className="gap-5">
      <TabsList className="h-12! w-full justify-start gap-2 rounded-xl bg-white p-1 sm:w-fit"><TabsTrigger value="settings" className="rounded-lg px-4 data-active:bg-primary data-active:text-primary-foreground data-active:shadow-none"><Settings2 aria-hidden="true" />Pengaturan Tryout</TabsTrigger><TabsTrigger value="soal" disabled={!tryout} className="rounded-lg px-4 data-active:bg-primary data-active:text-primary-foreground data-active:shadow-none"><ClipboardList aria-hidden="true" />Soal</TabsTrigger></TabsList>
      <TabsContent value="settings" keepMounted><TryoutForm key={tryout?.id ?? 'new'} tryout={tryout} onClose={() => router.push('/admin/tryouts')} onSaved={(saved) => { if (!tryoutId) router.replace(`/admin/tryouts/${saved.id}/edit?tab=soal`); }} /></TabsContent>
      <TabsContent value="soal" keepMounted>{tryout && <TryoutQuestions key={tryout.id} tryout={tryout} />}</TabsContent>
    </Tabs>
  </div>;
}
