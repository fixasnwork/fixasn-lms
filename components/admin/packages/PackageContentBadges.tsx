import { Badge } from '@/components/shadcn/badge';
import { Skeleton } from '@/components/shadcn/skeleton';
import type { PackageContentSummary } from '@/lib/packageContent';

export default function PackageContentBadges({ summary, pending }: { summary?: PackageContentSummary; pending: boolean }) {
  if (pending) return <Skeleton aria-label="Memuat jenis konten paket" className="h-6 w-28" />;
  if (!summary) return <p className="text-xs text-slate-500">Jenis konten belum tersedia.</p>;
  if (!summary.types.length) return null;

  return <div className="flex flex-wrap gap-1.5" aria-label="Jenis konten paket">
    <Badge className={`border-0 ${summary.types.includes('SKB') ? 'bg-violet-50 text-violet-700' : 'bg-blue-50 text-blue-700'}`}>{summary.types.join(' + ')}</Badge>
    {summary.positions.map((position) => <Badge key={position.id} className="h-auto max-w-full whitespace-normal border-0 bg-slate-100 text-slate-600">{position.name}</Badge>)}
    {summary.hasUnassignedPosition && <Badge className="h-auto whitespace-normal border-0 bg-amber-50 text-amber-700">Jabatan belum ditentukan</Badge>}
  </div>;
}
