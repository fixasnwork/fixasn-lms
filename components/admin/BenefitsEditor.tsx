'use client';

import { Button } from '@/components/ui';

export default function BenefitsEditor({ value, onChange }: { value: string[]; onChange: (value: string[]) => void }) {
  function move(index: number, delta: number) {
    const next = [...value];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    onChange(next);
  }
  return <fieldset className="min-w-0 space-y-2">
    <legend className="mb-2 text-xs font-bold text-gray-600">Benefit paket (sesuai urutan tampilan)</legend>
    {value.map((benefit, index) => <div key={index} className="flex flex-wrap items-center gap-1.5">
      <input aria-label={`Benefit ${index + 1}`} maxLength={300} value={benefit} onChange={(event) => onChange(value.map((item, i) => i === index ? event.target.value : item))} className="min-h-10 min-w-0 flex-1 rounded-lg bg-gray-100 px-3 text-sm" />
      <button type="button" aria-label={`Naikkan benefit ${index + 1}`} disabled={index === 0} onClick={() => move(index, -1)} className="min-h-10 rounded-lg bg-gray-100 px-3 disabled:opacity-30">↑</button>
      <button type="button" aria-label={`Turunkan benefit ${index + 1}`} disabled={index === value.length - 1} onClick={() => move(index, 1)} className="min-h-10 rounded-lg bg-gray-100 px-3 disabled:opacity-30">↓</button>
      <button type="button" aria-label={`Hapus benefit ${index + 1}`} onClick={() => onChange(value.filter((_, i) => i !== index))} className="min-h-10 rounded-lg bg-red-50 px-3 text-xs text-red-700">Hapus</button>
    </div>)}
    <Button size="sm" variant="ghost" disabled={value.length >= 50} onClick={() => onChange([...value, ''])}>Tambah Benefit</Button>
  </fieldset>;
}
