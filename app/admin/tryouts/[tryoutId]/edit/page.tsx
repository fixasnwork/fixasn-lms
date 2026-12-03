import { notFound } from 'next/navigation';
import TryoutEditor from '@/components/admin/tryouts/TryoutEditor';

export default async function EditTryoutPage({ params, searchParams }: {
  params: Promise<{ tryoutId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tryoutId } = await params;
  const { tab } = await searchParams;
  const id = Number(tryoutId);
  if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) notFound();
  return <TryoutEditor key={id} tryoutId={id} initialTab={tab === 'soal' ? 'soal' : 'settings'} />;
}
