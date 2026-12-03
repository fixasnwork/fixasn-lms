import { passingGradeDescription, type PassingGradeResult } from '@/lib/passingGrade';

export function PassingGradeBadge({ passed, target = false }: { passed: boolean; target?: boolean }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${passed ? 'bg-emerald-700 text-white' : 'bg-red-700 text-white'}`}>
    {target ? passed ? 'Target Tercapai' : 'Belum Tercapai' : passed ? 'Memenuhi PG' : 'Belum Memenuhi PG'}
  </span>;
}

export default function PassingGradeStatus({ result, showBadge = true }: { result: PassingGradeResult; showBadge?: boolean }) {
  return <div className="space-y-2 text-xs leading-relaxed">
    {/* <p className="text-slate-600">{result.description ?? passingGradeDescription(result.policy)}</p> */}
    {result.overall == null ? <p className="text-slate-500">{result.reason}</p> : showBadge && <PassingGradeBadge passed={result.overall} target={result.policy.type === 'SKB'} />}
    {/* {result.policy.type === 'SKD' && result.overall != null && <p className="text-slate-500">Status berdasarkan seluruh kategori, bukan total skor saja. Memenuhi PG bukan pengumuman kelulusan seleksi CPNS.</p>} */}
  </div>;
}
