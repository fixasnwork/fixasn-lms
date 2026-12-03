import { getScore } from "@/lib/scoring";
import type { Question, QuestionCategory } from "@/lib/types";

export type ReportStatus = "priority" | "practice" | "strong" | "insufficient";
export interface ReportGroup {
  key: string;
  name: string;
  category: QuestionCategory;
  indices: number[];
  answered: number;
  empty: number;
  score: number;
  maxScore: number;
  unscored: number;
  percentage: number | null;
  status: ReportStatus;
}

export function reportTopicKey(question: Question): string {
  return `${question.category}:${question.topicId != null ? `id-${question.topicId}` : `name-${question.topicName?.trim() || "unassigned"}`}`;
}

function group(key: string, name: string, category: QuestionCategory): ReportGroup {
  return { key, name, category, indices: [], answered: 0, empty: 0, score: 0, maxScore: 0, unscored: 0, percentage: null, status: "insufficient" };
}

/** Use the effective snapshot weights, including tryout-specific overrides. */
export function getTryoutReport(questions: Question[], answers: Record<number, number>) {
  const categories = new Map<QuestionCategory, ReportGroup>();
  const topics = new Map<string, ReportGroup>();
  questions.forEach((question, index) => {
    if (!categories.has(question.category)) categories.set(question.category, group(question.category, question.category, question.category));
    const key = reportTopicKey(question);
    if (!topics.has(key)) topics.set(key, group(key, question.topicName?.trim() || "Belum dikelompokkan", question.category));
    const maxScore = Math.max(0, ...question.options.map((_, optionIndex) => getScore(question, optionIndex)));
    const answered = Number.isInteger(answers[index]) && !!question.options[answers[index]];
    for (const entry of [categories.get(question.category)!, topics.get(key)!]) {
      entry.indices.push(index);
      entry.answered += Number(answered);
      entry.empty += Number(!answered);
      entry.score += getScore(question, answers[index]);
      entry.maxScore += maxScore;
      if (maxScore === 0) entry.unscored++;
    }
  });
  for (const entry of [...categories.values(), ...topics.values()]) {
    entry.percentage = entry.maxScore > 0 && entry.unscored === 0 ? Math.round(entry.score / entry.maxScore * 100) : null;
    entry.status = entry.percentage == null ? "insufficient" : entry.percentage < 50 ? "priority" : entry.percentage < 75 ? "practice" : "strong";
  }
  return {
    categories: [...categories.values()], topics: [...topics.values()],
    answered: [...categories.values()].reduce((sum, entry) => sum + entry.answered, 0),
    empty: [...categories.values()].reduce((sum, entry) => sum + entry.empty, 0),
    maxScore: [...categories.values()].reduce((sum, entry) => sum + entry.maxScore, 0),
    unscored: [...categories.values()].reduce((sum, entry) => sum + entry.unscored, 0),
  };
}

/** Elapsed countdown time, never wall-clock time (attempts can be resumed). */
export function reportDuration(durationMin: number, timeLeftSeconds?: number | null): string {
  if (timeLeftSeconds == null || !Number.isFinite(timeLeftSeconds)) return "Belum tersedia";
  const seconds = Math.max(0, Math.min(durationMin * 60, durationMin * 60 - timeLeftSeconds));
  const minutes = Math.floor(seconds / 60);
  return minutes >= 60 ? `${Math.floor(minutes / 60)} j ${minutes % 60} m` : `${minutes} m ${Math.floor(seconds % 60)} dtk`;
}
