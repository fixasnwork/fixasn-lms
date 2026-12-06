"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, BookOpen, ChartNoAxesCombined, CircleCheck, Stethoscope } from "lucide-react";

const CARDS = [
  { title: "SKB Kesehatan", subtitle: "Latihan sesuai jabatan", icon: Stethoscope, points: ["Latihan sesuai jabatan", "Simulasi seperti ujian asli", "Pembahasan soal"] },
  { title: "Rapor & Analisis", subtitle: "Kenali fokus belajarmu", icon: ChartNoAxesCombined, points: ["Capaian per topik", "Kenali kelemahan", "Tentukan fokus belajar"] },
  { title: "Pembahasan Soal", subtitle: "Pahami setiap jawaban", icon: BookOpen, points: ["Tinjau jawaban latihan", "Pahami pembahasan", "Pelajari kembali topik"] },
];

export function SkbCardStack() {
  const [front, setFront] = useState(0);
  const [dragging, setDragging] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (dragging || reducedMotion !== false) return;
    const timer = setInterval(() => {
      if (!document.hidden) setFront((current) => (current + 1) % CARDS.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [dragging, reducedMotion]);

  return (
    <div role="region" aria-label="Tumpukan kartu fitur SKB Kesehatan"
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        setFront((current) => (current + (event.key === "ArrowRight" ? 1 : CARDS.length - 1)) % CARDS.length);
      }}>
      <div className="relative mx-auto h-[26rem] w-full max-w-md sm:h-[29rem]">
        <div aria-hidden="true" className="absolute inset-x-0 top-16 bottom-10 rounded-[2rem] bg-blue-50" />
        {CARDS.map((card, index) => {
          const position = (index - front + CARDS.length) % CARDS.length;
          const Icon = card.icon;
          return (
            <motion.button key={card.title} type="button"
              aria-label={position === 0 ? `${card.title}, kartu terdepan. Geser untuk mengganti kartu` : `Tampilkan kartu ${card.title} di depan`}
              aria-pressed={position === 0}
              className="absolute top-8 left-[12%] flex h-[22rem] w-[68%] touch-pan-y select-none flex-col rounded-xl border border-brand/10 bg-white p-5 text-left text-brand-dark outline-offset-4 focus-visible:outline-2 focus-visible:outline-brand sm:h-96 sm:p-6"
              style={{ zIndex: CARDS.length - position, cursor: position === 0 ? "grab" : "pointer" }}
              animate={{ x: ["-5%", "14%", "26%"][position], y: [0, 12, 24][position], rotate: [-7, 5, 13][position], scale: [1, 0.95, 0.9][position] }}
              transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 240, damping: 26 }}
              drag={position === 0 ? "x" : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.7} dragSnapToOrigin
              onDragStart={() => setDragging(true)}
              onPointerCancel={() => setDragging(false)}
              onDragEnd={(_, info) => {
                setDragging(false);
                if (Math.abs(info.offset.x) > 45 || Math.abs(info.velocity.x) > 400) {
                  const direction = info.offset.x || info.velocity.x;
                  setFront((current) => (current + (direction < 0 ? 1 : CARDS.length - 1)) % CARDS.length);
                }
              }}
              onClick={() => { if (position !== 0) setFront(index); }}>
              <span className="flex w-full items-center justify-between gap-3">
                <span className="text-[10px] font-extrabold tracking-wide sm:text-xs">ZONA ASN KESEHATAN</span>
                <Icon aria-hidden="true" className="size-5 shrink-0 text-primary" />
              </span>
              <span className="mt-5 text-[10px] font-semibold tracking-widest text-brand-secondary">PERSIAPAN CPNS</span>
              <span className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">{card.title}</span>
              <span className="mt-2 text-xs text-muted-foreground">{card.subtitle}</span>
              <span className="mt-5 flex flex-col gap-3">
                {card.points.map((point) => <span key={point} className="flex items-center gap-2 text-xs font-medium">
                  <CircleCheck aria-hidden="true" className="size-3.5 shrink-0 text-primary" />{point}
                </span>)}
              </span>
              {index === 1 && <span aria-hidden="true" className="mt-5 flex w-full flex-col gap-2">
                {["w-4/5 bg-brand-secondary", "w-2/5 bg-amber-400", "w-3/5 bg-brand-secondary/60"].map((fill) => <span key={fill} className="h-1.5 rounded-full bg-slate-100"><span className={`block h-full rounded-full ${fill}`} /></span>)}
              </span>}
              <span aria-hidden="true" className="mt-auto h-1.5 w-12 rounded-full bg-brand-secondary" />
            </motion.button>
          );
        })}
      </div>
      <div className="flex items-center justify-center gap-3 text-xs text-muted-foreground">
        <button type="button" aria-label="Kartu sebelumnya"
          onClick={() => setFront((current) => (current + CARDS.length - 1) % CARDS.length)}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          <ArrowLeft aria-hidden="true" className="size-5" />
        </button>
        <button type="button" aria-label="Kartu berikutnya"
          onClick={() => setFront((current) => (current + 1) % CARDS.length)}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          <ArrowRight aria-hidden="true" className="size-5" />
        </button>
      </div>
    </div>
  );
}
