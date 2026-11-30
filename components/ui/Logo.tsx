'use client';

import Image from 'next/image';
import type { LogoConfig } from '@/lib/types';
import { resolveBrandName } from '@/lib/brand';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  cfg?: Partial<LogoConfig>;
  className?: string;
}

export default function Logo({ size = 'md', cfg = {}, className = '' }: LogoProps) {
  const imgH = { sm: 28, md: 38, lg: 50 }[size];

  const brandName = resolveBrandName(cfg.namaApp);
  const textSize = { sm: 'text-sm', md: 'text-base', lg: 'text-xl' }[size];

  return (
    <div className={`flex min-w-0 items-center gap-2 ${className}`}>
      {cfg.customImg ? <Image
        src={cfg.customImg}
        alt={brandName}
        width={imgH * 4}
        height={imgH}
        style={{ objectFit: 'contain', height: imgH, width: 'auto' }}
        className="flex-shrink-0"
      /> : <>
        <Image src="/logo_only.png" alt="" width={imgH} height={imgH} className="shrink-0 object-contain" style={{ height: imgH, width: imgH }} />
        <span className={`max-w-48 font-extrabold leading-tight text-brand ${textSize}`}>{brandName}</span>
      </>}
    </div>
  );
}
