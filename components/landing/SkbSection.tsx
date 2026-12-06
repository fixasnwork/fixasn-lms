"use client";

import { ArrowRight, Check, Stethoscope } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/shadcn/button";
import { SkbCardStack } from "./SkbCardStack";
import { useTryouts } from "@/hooks/useTryoutQueries";
import { isAvailable } from "@/lib/availability";
import type { Package } from "@/lib/types";

const BENEFITS = [
  "Rapor & analisis per topik untuk mengenali kelemahan dan menentukan fokus belajar",
  "Latihan soal SKB sesuai jabatan yang kamu tuju",
  "Pembahasan untuk memahami jawaban dan mengulas kesalahan",
  "Simulasi seperti ujian asli untuk melatih kesiapan ujian",
];

export function SkbSection({ packages }: {
  packages: Package[];
  isLoading?: boolean;
  isError?: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const reveal = {
    hidden: { opacity: reducedMotion ? 1 : 0, y: reducedMotion ? 0 : 20 },
    visible: { opacity: 1, y: 0, transition: { duration: reducedMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] } },
  } as const;
  const stagger = {
    hidden: {},
    visible: { transition: { staggerChildren: reducedMotion ? 0 : 0.08 } },
  };
  const tryouts = useTryouts();
  const positions = new Map<number, { name: string; packageId: number }>();

  for (const pkg of packages) {
    if (pkg.isTrial || !isAvailable(pkg)) continue;
    for (const tryout of tryouts.data?.[String(pkg.id)] ?? []) {
      if (tryout.type !== "SKB" || !tryout.positionId || !tryout.positionName?.trim() ||
          !isAvailable(tryout) || !(tryout._questionCount ?? tryout.questions.length)) continue;
      if (!positions.has(tryout.positionId)) {
        positions.set(tryout.positionId, { name: tryout.positionName, packageId: pkg.id });
      }
    }
  }

  const shown = [...positions.entries()].slice(0, 6);

  return (
    <section id="skb" aria-labelledby="skb-title" className="relative isolate scroll-mt-24 overflow-hidden border-b border-border/60 bg-transparent py-14 sm:py-20">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,rgba(37,99,235,0.07),transparent_55%),radial-gradient(ellipse_at_top_right,rgba(250,204,21,0.09),transparent_50%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgba(27,58,107,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(27,58,107,0.035)_1px,transparent_1px)] bg-size-[32px_32px]" />
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-6">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-12">
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.15 }} variants={stagger}
          className="flex min-w-0 flex-col items-start gap-5">
          <motion.span variants={reveal} className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Stethoscope className="size-6" aria-hidden="true" />
          </motion.span>
          <motion.p variants={reveal} className="text-xs font-semibold tracking-[0.18em] text-muted-foreground">PERSIAPAN SKB KESEHATAN</motion.p>
          <motion.h2 variants={reveal} id="skb-title" className="text-3xl font-semibold leading-tight tracking-tight text-brand-dark sm:text-4xl">
            Mantapkan SKB Kesehatan,<br />
            <span className="text-brand-secondary">Raih Peluang Lolos CPNS</span>
          </motion.h2>
          <motion.p variants={reveal} className="max-w-md text-base leading-7 text-muted-foreground sm:text-lg">
            Selangkah lebih dekat menuju ASN tenaga kesehatan. Latihan sesuai jabatan, pahami pembahasan, lalu gunakan rapor analisis untuk mengetahui topik yang perlu diperkuat. Jadi, kamu tahu harus fokus belajar apa selanjutnya.
          </motion.p>
          <motion.ul variants={stagger} className="flex flex-col gap-4 py-2" aria-label="Manfaat persiapan SKB">
            {BENEFITS.map((benefit) => (
              <motion.li variants={reveal} key={benefit} className="flex items-start gap-3 text-sm font-medium leading-6 text-brand-dark sm:text-base">
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Check className="size-4" aria-hidden="true" /></span>
                {benefit}
              </motion.li>
            ))}
          </motion.ul>
          <motion.div variants={reveal}>
          <Button render={<a href={shown.length ? `#paket-${shown[0][1].packageId}` : "#paket"} />} nativeButton={false}
            size="lg" className="mt-2 bg-brand text-white hover:bg-brand-dark">
            Belajar Sekarang <ArrowRight aria-hidden="true" />
          </Button>
          </motion.div>
        </motion.div>

        <motion.div initial={{ opacity: reducedMotion ? 1 : 0, y: reducedMotion ? 0 : 24 }}
          whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: reducedMotion ? 0 : 0.6, delay: reducedMotion ? 0 : 0.15, ease: [0.22, 1, 0.36, 1] }} className="min-w-0">
          <SkbCardStack />
        </motion.div>
        </div>
      </div>
    </section>
  );
}
