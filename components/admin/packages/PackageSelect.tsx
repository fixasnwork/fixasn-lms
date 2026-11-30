'use client';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/shadcn/select';

export default function PackageSelect({ label, value, options, onChange, className = '' }: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  className?: string;
}) {
  return <Select items={options} value={value} onValueChange={(next) => { if (next !== null) onChange(next); }}>
    <SelectTrigger aria-label={label} className={`w-full min-w-0 rounded-xl border-0 bg-slate-100 shadow-none data-[size=default]:h-10 ${className}`}><SelectValue /></SelectTrigger>
    <SelectContent>{options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
  </Select>;
}
