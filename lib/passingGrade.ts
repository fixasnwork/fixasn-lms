import { getScore } from "@/lib/scoring";
import type { PassingGrade, Question, QuestionCategory, Tryout } from "@/lib/types";

export const DEFAULT_SKD_PASSING_GRADE = { type: "SKD", preset: "cpns-2026", twk: 65, tiu: 80, tkp: 166 } as const;
export const PASSING_GRADE_SOURCE = "https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb674.pdf";
const scoreValue = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= 2147483647;

export function parsePassingGrade(value: unknown, type: string): PassingGrade | null {
  if (!value || typeof value !== "object") return null;
  const policy = value as Record<string, unknown>;
  if (type === "SKB") return policy.type === "SKB" && (policy.target === null || (scoreValue(policy.target) && policy.target > 0)) ? { type: "SKB", target: policy.target as number | null } : null;
  if (type !== "SKD" || policy.type !== "SKD" || !scoreValue(policy.twk) || !scoreValue(policy.tiu) || !scoreValue(policy.tkp)) return null;
  if (policy.preset !== "custom" && policy.preset !== "cpns-2026") return null;
  if (policy.preset === "cpns-2026" && (policy.twk !== 65 || policy.tiu !== 80 || policy.tkp !== 166)) return null;
  return { type: "SKD", preset: policy.preset, twk: policy.twk, tiu: policy.tiu, tkp: policy.tkp };
}

/** Null database policies use type-specific defaults; old snapshots stay unchanged. */
export function resolvePassingGrade(type: string | undefined, value: unknown): PassingGrade {
  return parsePassingGrade(value, type ?? "SKD") ?? (type === "SKB" ? { type: "SKB", target: null } : { ...DEFAULT_SKD_PASSING_GRADE });
}

/** The official preset requires a full, officially weighted SKD paper. No rescaling. */
export function isOfficialSkdScale(questions: Question[]): boolean {
  const counts = { TWK: 0, TIU: 0, TKP: 0 };
  for (const question of questions) {
    if (question.category === "SKB" || question.options.length !== 5) return false;
    counts[question.category]++;
    const weights = question.options.map((_, index) => getScore(question, index));
    if (question.category === "TKP") {
      if (Math.max(...weights) !== 5 || weights.some((weight) => !Number.isInteger(weight) || weight < 1 || weight > 5)) return false;
    } else if (question.correctAnswer == null || weights.some((weight, index) => weight !== (index === question.correctAnswer ? 5 : 0))) return false;
  }
  return counts.TWK === 30 && counts.TIU === 35 && counts.TKP === 45;
}

export interface PassingGradeResult {
  policy: PassingGrade;
  overall: boolean | null;
  categories: Partial<Record<QuestionCategory, { threshold: number; passed: boolean }>>;
  reason?: string;
  description?: string;
}

/** Interpret historical score units without rewriting scores or applying current admin settings. */
function historicalSkdPolicy(tryout: Tryout): PassingGrade | null {
  if (!tryout.questions.length) return null;
  const thresholds = { twk: 65, tiu: 80, tkp: 166 };
  for (const category of ['TWK', 'TIU'] as const) {
    const questions = tryout.questions.filter((question) => question.category === category);
    if (!questions.length) continue;
    const units = [1, 5].filter((candidate) => questions.every((question) => question.correctAnswer != null && question.options.length > question.correctAnswer && question.options.every((_, index) => getScore(question, index) === (index === question.correctAnswer ? candidate : 0))));
    if (units.length !== 1) return null;
    const unit = units[0];
    const key = category === 'TWK' ? 'twk' : 'tiu';
    thresholds[key] = DEFAULT_SKD_PASSING_GRADE[key] * unit / 5;
  }
  return { type: 'SKD', preset: 'custom', ...thresholds };
}

export function evaluatePassingGrade(tryout: Tryout, scores: { twkScore: number; tiuScore: number; tkpScore: number; totalScore: number }): PassingGradeResult {
  const historical = tryout.type !== 'SKB' && tryout.passingGrade == null ? historicalSkdPolicy(tryout) : null;
  const policy = historical ?? resolvePassingGrade(tryout.type, tryout.passingGrade);
  const result: PassingGradeResult = { policy, overall: null, categories: {} };
  // if (historical?.type === 'SKD') result.description = `Passing grade CPNS pada skala hasil ini: TWK ${historical.twk} · TIU ${historical.tiu} · TKP ${historical.tkp}. Status memakai skor tersimpan; nilai asli tidak diubah.${tryout.passingGradeUsesCurrentQuestions ? ' Acuan bobot berasal dari soal yang terhubung saat ini karena pengerjaan ini belum memiliki snapshot.' : ''}`;
  if (tryout.passingGradeUnavailable) return { ...result, reason: "Passing grade belum tersedia untuk hasil ini." };
  if (policy.type === "SKB") {
    if (policy.target == null) return { ...result, reason: "Target skor belum diatur." };
    return { ...result, overall: scores.totalScore >= policy.target, categories: { SKB: { threshold: policy.target, passed: scores.totalScore >= policy.target } } };
  }
  if (policy.preset === "cpns-2026" && (!isOfficialSkdScale(tryout.questions) || scores.twkScore % 5 !== 0 || scores.tiuScore % 5 !== 0 || scores.twkScore > 150 || scores.tiuScore > 175 || scores.tkpScore > 225)) {
    return { ...result, reason: "Passing grade belum tersedia untuk hasil ini. Skala atau jumlah soal belum sesuai preset CPNS." };
  }
  result.categories = {
    TWK: { threshold: policy.twk, passed: scores.twkScore >= policy.twk },
    TIU: { threshold: policy.tiu, passed: scores.tiuScore >= policy.tiu },
    TKP: { threshold: policy.tkp, passed: scores.tkpScore >= policy.tkp },
  };
  result.overall = Object.values(result.categories).every((category) => category.passed);
  return result;
}

export function passingGradeDescription(policy: PassingGrade): string {
  return policy.type === "SKB" ? policy.target == null ? "Target skor SKB belum diatur." : `Target latihan SKB: ${policy.target} poin.` : `Passing grade: TWK ${policy.twk} · TIU ${policy.tiu} · TKP ${policy.tkp}${policy.preset === "cpns-2026" ? " (CPNS 2026 — Formasi Umum)" : " (Kustom)"}.`;
}
