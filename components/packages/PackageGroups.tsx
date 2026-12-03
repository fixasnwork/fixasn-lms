'use client';

import { usePackageGroups } from '@/hooks/usePackageGroups';
import GroupSocialIcon from './GroupSocialIcon';

export default function PackageGroups({ packageId, showWhatsApp = true }: { packageId: number; showWhatsApp?: boolean }) {
  const groups = usePackageGroups(packageId);
  if (groups.isPending) return <p role="status" className="text-xs text-slate-500">Memuat grup peserta...</p>;
  if (groups.isError) return <button type="button" className="min-h-10 rounded-lg px-2 text-xs text-red-700 underline focus-visible:outline-2" onClick={() => void groups.refetch()}>Gagal memuat grup. Coba lagi</button>;
  if (!groups.data?.hasAccess || (!groups.data.telegramGroupUrl && !(showWhatsApp && groups.data.whatsappGroupUrl))) return null;
  const linkClass = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2';
  return <section aria-label="Grup peserta" className="space-y-2"><p className="text-sm font-semibold text-slate-700">Grup peserta</p><div className="flex flex-wrap gap-2">
    {groups.data.telegramGroupUrl && <a href={groups.data.telegramGroupUrl} target="_blank" rel="noopener noreferrer" className={`${linkClass} bg-blue-50 text-blue-700 hover:bg-blue-100`}><GroupSocialIcon network="telegram" />Gabung Telegram</a>}
    {showWhatsApp && groups.data.whatsappGroupUrl && <a href={groups.data.whatsappGroupUrl} target="_blank" rel="noopener noreferrer" className={`${linkClass} bg-emerald-50 text-emerald-700 hover:bg-emerald-100`}><GroupSocialIcon network="whatsapp" />Gabung WhatsApp</a>}
  </div></section>;
}
