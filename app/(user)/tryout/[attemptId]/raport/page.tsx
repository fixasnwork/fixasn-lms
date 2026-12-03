"use client";

import Link from "next/link";
import { use, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAttempt } from "@/hooks/useTryoutQueries";
import TryoutReport from "@/components/tryout/TryoutReport";
import PageLoading from "@/components/ui/PageLoading";

export default function TryoutReportPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = use(params);
  const router = useRouter();
  const { data, isPending, isFetching, error, refetch } = useAttempt(attemptId);

  useEffect(() => {
    if (!isFetching && data && !data.attempt.finishedAt) router.replace(`/tryout/${attemptId}`);
  }, [data, isFetching, attemptId, router]);

  if (error) return <section className="mx-auto max-w-xl rounded-2xl bg-white p-6">
    <h1 className="font-semibold text-slate-900">Raport belum dapat dibuka</h1>
    <p role="alert" className="mt-2 text-sm text-slate-600">Pastikan pengerjaan tersedia dan masa akses paket masih aktif.</p>
    <div className="mt-4 flex flex-wrap gap-2">
      <button type="button" onClick={() => void refetch()} className="min-h-11 rounded-xl bg-brand px-4 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">Coba lagi</button>
      <Link href="/tryout" className="inline-flex min-h-11 items-center rounded-xl bg-slate-100 px-4 text-sm font-semibold text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">Daftar tryout</Link>
    </div>
  </section>;
  if (isPending || !data?.attempt.finishedAt) return <PageLoading label="Memuat raport tryout..." />;
  return <TryoutReport {...data} />;
}
