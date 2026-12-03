'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ChevronLeft, ChevronUp, Minus, RefreshCw, UsersRound } from 'lucide-react';
import { Button } from '@/components/shadcn/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/shadcn/dropdown-menu';
import { useUserPackageGroups } from '@/hooks/usePackageGroups';
import { useIsMobile } from '@/hooks/use-mobile';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/shadcn/sheet';
import GroupSocialIcon from './GroupSocialIcon';

const minimizedStorageKey = 'package-group-menu-minimized';

export default function FloatingGroupMenu() {
  const pathname = usePathname();
  if (pathname && /^\/tryout\/[^/]+\/?$/.test(pathname)) return null;
  return <DelayedGroupMenu key={pathname} />;
}

function DelayedGroupMenu() {
  const isMobile = useIsMobile();
  const [visible, setVisible] = useState(false);
  const [minimized, setMinimized] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      try { setMinimized(sessionStorage.getItem(minimizedStorageKey) === '1'); } catch { /* Storage may be unavailable in private browsing. */ }
      setVisible(true);
    }, 3000);
    return () => clearTimeout(timer);
  }, []);
  function changeMinimized(value: boolean) {
    setMinimized(value);
    try { sessionStorage.setItem(minimizedStorageKey, value ? '1' : '0'); } catch { /* Keep the control usable without storage. */ }
  }
  return visible ? <GroupMenuContent key={isMobile ? 'mobile' : 'desktop'} isMobile={isMobile} minimized={minimized} onMinimizedChange={changeMinimized} /> : null;
}

function GroupMenuContent({ isMobile, minimized, onMinimizedChange }: { isMobile: boolean; minimized: boolean; onMinimizedChange: (value: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);
  const query = useUserPackageGroups(open);
  useEffect(() => {
    if (moveFocus.current) { container.current?.querySelector('button')?.focus(); moveFocus.current = false; }
  }, [minimized]);
  function changeMinimized(value: boolean) {
    setOpen(false);
    moveFocus.current = true;
    onMinimizedChange(value);
  }
  const floatingClassName = 'fixed right-4 bottom-[calc(env(safe-area-inset-bottom,0px)+6rem)] z-30 flex items-center gap-2 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-4 motion-safe:duration-500 sm:right-7 md:bottom-7';
  const minimizeButton = <Button size="icon" variant="secondary" aria-label="Minimalkan tombol grup" title="Minimalkan" onClick={() => changeMinimized(true)} className="size-11 rounded-full bg-white text-brand hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"><Minus aria-hidden="true" className="size-4" /></Button>;
  if (minimized && !isMobile) return <div ref={container} className={floatingClassName}>
    <Button size="icon" aria-label="Tampilkan tombol grup" title="Tampilkan grup" onClick={() => changeMinimized(false)} className="size-11 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"><ChevronLeft aria-hidden="true" className="size-5" /></Button>
  </div>;
  if (isMobile) return <div ref={container} className={floatingClassName}>
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button size="icon" className="size-12 rounded-full bg-primary text-primary-foreground hover:bg-primary/90" />} aria-label="Gabung Grup"><UsersRound aria-hidden="true" className="size-6" /></SheetTrigger>
      <SheetContent side="bottom" overlayClassName="bg-black/40 supports-backdrop-filter:backdrop-blur-none" className="max-h-[80dvh] gap-0 overflow-hidden rounded-t-2xl border-0 bg-primary text-primary-foreground shadow-none [&_[data-slot=sheet-close]]:text-primary-foreground [&_[data-slot=sheet-close]:hover]:bg-primary-foreground/15">
        <SheetHeader className="shrink-0 pr-14"><SheetTitle className="text-primary-foreground">Gabung Grup</SheetTitle><SheetDescription className="text-primary-foreground/70">Pilih grup peserta sesuai paket belajarmu.</SheetDescription></SheetHeader>
        <div className="min-h-0 space-y-5 overflow-y-auto overscroll-contain px-4 pt-2 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)]">
          {query.isPending ? <p role="status" className="py-4 text-sm text-primary-foreground/70">Memuat grup peserta...</p> : query.isError ? <Button variant="ghost" className="text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground" onClick={() => void query.refetch()}><RefreshCw aria-hidden="true" />Gagal memuat. Coba lagi</Button> : query.data?.length ? query.data.map((pkg) => <section key={pkg.id} aria-label={pkg.name} className="space-y-2">
            <h3 className="text-sm font-medium break-words text-primary-foreground/70">{pkg.name}</h3>
            {pkg.whatsappGroupUrl && <a href={pkg.whatsappGroupUrl} target="_blank" rel="noopener noreferrer" aria-label={`Gabung WhatsApp: ${pkg.name}`} onClick={() => setOpen(false)} className="flex min-h-14 items-center gap-3 rounded-xl bg-primary-foreground/10 px-3 py-2 text-sm font-medium hover:bg-primary-foreground/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-foreground"><GroupSocialIcon network="whatsapp" size={36} />Grup WhatsApp</a>}
            {pkg.telegramGroupUrl && <a href={pkg.telegramGroupUrl} target="_blank" rel="noopener noreferrer" aria-label={`Gabung Telegram: ${pkg.name}`} onClick={() => setOpen(false)} className="flex min-h-14 items-center gap-3 rounded-xl bg-primary-foreground/10 px-3 py-2 text-sm font-medium hover:bg-primary-foreground/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-foreground"><GroupSocialIcon network="telegram" size={36} />Grup Telegram</a>}
          </section>) : <p role="status" className="py-4 text-sm leading-relaxed text-primary-foreground/70">Belum ada grup peserta. Grup muncul setelah akses paket aktif dan link grup tersedia.</p>}
        </div>
      </SheetContent>
    </Sheet>
  </div>;
  return <div ref={container} className={floatingClassName}>
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger render={<Button className="h-16 gap-3 rounded-full bg-primary px-5 text-primary-foreground hover:bg-primary/90" />} aria-label="Gabung Grup">
        <span className="flex items-center gap-1"><GroupSocialIcon network="whatsapp" size={40} /><GroupSocialIcon network="telegram" size={40} /></span>
        <span>Gabung Grup</span><ChevronUp aria-hidden="true" className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="end" sideOffset={10} aria-label="Grup peserta" className="max-h-[min(60dvh,24rem)] w-80 max-w-[calc(100vw-2rem)] rounded-2xl bg-primary p-2 text-primary-foreground shadow-none ring-0 [&_[data-slot=dropdown-menu-separator]]:bg-primary-foreground/20 [&_[data-slot=dropdown-menu-item]]:text-primary-foreground [&_[data-slot=dropdown-menu-item]:focus]:bg-primary-foreground/15 [&_[data-slot=dropdown-menu-item][data-highlighted]]:bg-primary-foreground/15">
        {query.isPending ? <DropdownMenuItem disabled>Memuat grup peserta...</DropdownMenuItem> : query.isError ? <DropdownMenuItem onClick={() => void query.refetch()}><RefreshCw aria-hidden="true" />Gagal memuat. Coba lagi</DropdownMenuItem> : query.data?.length ? query.data.map((pkg, index) => <DropdownMenuGroup key={pkg.id}>
          {index > 0 && <DropdownMenuSeparator />}
          <DropdownMenuLabel className="px-3 pt-3 pb-2 whitespace-normal break-words text-primary-foreground/70">{pkg.name}</DropdownMenuLabel>
          {pkg.whatsappGroupUrl && <DropdownMenuItem render={<a href={pkg.whatsappGroupUrl} target="_blank" rel="noopener noreferrer" />} aria-label={`Gabung WhatsApp: ${pkg.name}`} className="min-h-14 rounded-xl px-3"><GroupSocialIcon network="whatsapp" size={36} />Grup WhatsApp</DropdownMenuItem>}
          {pkg.telegramGroupUrl && <DropdownMenuItem render={<a href={pkg.telegramGroupUrl} target="_blank" rel="noopener noreferrer" />} aria-label={`Gabung Telegram: ${pkg.name}`} className="min-h-14 rounded-xl px-3"><GroupSocialIcon network="telegram" size={36} />Grup Telegram</DropdownMenuItem>}
        </DropdownMenuGroup>) : <DropdownMenuItem disabled className="px-3 py-4 whitespace-normal">Belum ada grup peserta. Grup muncul setelah akses paket aktif dan link grup tersedia.</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
    {minimizeButton}
  </div>;
}
