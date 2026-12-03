import type { AttemptWithTryout } from '@/hooks/useTryoutQueries';
import { resolveBrandName } from '@/lib/brand';
import { evaluatePassingGrade } from '@/lib/passingGrade';
import { getTryoutReport, reportDuration } from '@/lib/tryoutReport';
import type { LogoConfig, QuestionCategory } from '@/lib/types';

export type ReportShareFormat = 'story';
export const REPORT_SHARE_FORMATS = {
  story: { label: 'Story / Status', width: 1080, height: 1920 },
} as const;

export interface ReportShareData {
  brand: { name: string; logo: string; customLogo: boolean; primary: string; secondary: string };
  title: string;
  type: 'SKD' | 'SKB';
  date: string;
  score: number;
  maximum: number | null;
  questionCount: number;
  answered: number;
  duration: string;
  passed: boolean | null;
  categories: { category: QuestionCategory; score: number; maximum: number | null; barMaximum: number; threshold: number | null; difference: number | null }[];
  strongest: { name: string; percentage: number } | null;
  weakest: { name: string; percentage: number } | null;
  websiteLabel: string;
  filename: string;
  historical: boolean;
}

function color(value: string | undefined, fallback: string): string {
  return value && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value) ? value : fallback;
}

/** Share the public landing page, never an authenticated attempt URL or owner identifier. */
export function reportShareWebsite(origin: string): URL {
  const base = new URL(origin);
  if (!['http:', 'https:'].includes(base.protocol)) throw new Error('Alamat web tidak valid.');
  const url = new URL('/', base.origin);
  return url;
}

export function buildReportShareData({ attempt, tryout }: AttemptWithTryout, config: Partial<LogoConfig>, origin: string): ReportShareData {
  if (!attempt.finishedAt) throw new Error('Selesaikan tryout untuk membagikan hasil.');
  const report = getTryoutReport(tryout.questions, attempt.answers);
  const grade = evaluatePassingGrade(tryout, attempt);
  const brandName = resolveBrandName(config.namaApp);
  const website = reportShareWebsite(origin);
  const isSkb = tryout.type === 'SKB';
  const eligible = report.topics.filter((topic) => topic.percentage != null && topic.indices.length >= 5 && topic.name !== 'Belum dikelompokkan');
  const strongest = [...eligible].sort((a, b) => b.percentage! - a.percentage!)[0];
  const weakest = [...eligible].filter((topic) => topic.key !== strongest?.key && topic.percentage! < 75).sort((a, b) => a.percentage! - b.percentage!)[0];
  const maximum = tryout.passingGradeUsesCurrentQuestions || report.unscored > 0 ? null : report.maxScore;
  return {
    brand: { name: brandName, logo: config.customImg || '/logo_only.png', customLogo: !!config.customImg, primary: color(config.themePrimary, '#1B3A6B'), secondary: color(config.themeSecondary, '#2563EB') },
    title: tryout.name,
    type: isSkb ? 'SKB' : 'SKD',
    date: new Date(attempt.finishedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }),
    score: attempt.totalScore,
    maximum,
    questionCount: tryout.questions.length,
    answered: report.answered,
    duration: reportDuration(tryout.durationMin, attempt.timeLeftSeconds),
    passed: grade.overall,
    categories: report.categories.map((entry) => {
      const score = entry.category === 'SKB' ? attempt.totalScore : entry.category === 'TWK' ? attempt.twkScore : entry.category === 'TIU' ? attempt.tiuScore : attempt.tkpScore;
      const threshold = grade.categories[entry.category]?.threshold ?? null;
      return { category: entry.category, score, maximum: tryout.passingGradeUsesCurrentQuestions || entry.unscored > 0 ? null : entry.maxScore, barMaximum: entry.maxScore, threshold, difference: threshold == null ? null : score - threshold };
    }),
    strongest: strongest ? { name: strongest.name, percentage: strongest.percentage! } : null,
    weakest: weakest ? { name: weakest.name, percentage: weakest.percentage! } : null,
    websiteLabel: website.host,
    filename: `hasil-${isSkb ? 'skb' : 'skd'}-${new Date(attempt.finishedAt).toISOString().slice(0, 10)}.png`,
    historical: !!tryout.passingGradeUsesCurrentQuestions,
  };
}
