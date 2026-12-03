import { isValidOptionWeight } from '@/lib/questionWeights';

export interface QuestionOptionInput {
  optionIndex?: number;
  optionText?: string | null;
  optionImage?: string | null;
  tkpValue?: number | null;
}
export interface AdminQuestionInput {
  confirmSharedEdit?: boolean;
  category?: string;
  usages?: string[];
  positionIds?: number[];
  topicId?: number | null;
  question?: string;
  questionImage?: string | null;
  correctAnswer?: number | null;
  explanation?: string | null;
  explanationImage?: string | null;
  options?: QuestionOptionInput[];
  optionWeights?: number[];
}

export function normalizeOptions(body: AdminQuestionInput): QuestionOptionInput[] {
  return (body.options ?? []).map((option, index) => ({
    optionIndex: index, optionText: option.optionText?.trim() || null,
    optionImage: option.optionImage?.trim() || null, tkpValue: option.tkpValue ?? null,
  }));
}

export function validateQuestion(body: AdminQuestionInput): string | null {
  if (!body || typeof body !== 'object') return 'Data soal tidak valid.';
  const category = body.category ?? 'TWK';
  const usages = body.usages ?? (category === 'SKB' ? ['SKB'] : ['SKD']);
  if (!['TWK', 'TIU', 'TKP', 'SKB'].includes(category)) return 'Kategori soal tidak valid.';
  if (!Array.isArray(usages) || !usages.length || usages.some((usage) => !['SKD', 'SKB'].includes(usage))) return 'Pilih penggunaan SKD atau SKB.';
  if (usages.includes('SKD') && category === 'SKB') return 'Soal SKD wajib memiliki kategori TWK, TIU, atau TKP.';
  for (const field of ['question', 'questionImage', 'explanation', 'explanationImage'] as const) {
    if (body[field] != null && typeof body[field] !== 'string') return 'Teks atau gambar soal tidak valid.';
  }
  if (!body.question?.trim() && !body.questionImage?.trim()) return 'Soal wajib memiliki teks atau gambar.';
  if (!Array.isArray(body.options) || body.options.length !== 5) return 'Isi kelima pilihan A–E.';
  for (const [index, option] of body.options.entries()) {
    if (!option || typeof option !== 'object' ||
        (option.optionText != null && typeof option.optionText !== 'string') ||
        (option.optionImage != null && typeof option.optionImage !== 'string')) return 'Pilihan jawaban tidak valid.';
    if (!option.optionText?.trim() && !option.optionImage?.trim()) return `Pilihan ${String.fromCharCode(65 + index)} wajib berisi teks atau gambar.`;
    if (option.optionIndex !== undefined && option.optionIndex !== index) return 'Urutan pilihan harus A–E.';
    if (option.tkpValue != null && !isValidOptionWeight(option.tkpValue)) return 'Bobot harus bilangan bulat nonnegatif.';
  }
  if (category !== 'TKP' || usages.includes('SKB') || body.correctAnswer != null) {
    if (typeof body.correctAnswer !== 'number' || !Number.isInteger(body.correctAnswer) || body.correctAnswer < 0 || body.correctAnswer > 4) return 'Pilih satu kunci jawaban A–E.';
  }
  if (body.optionWeights !== undefined && (!Array.isArray(body.optionWeights) || body.optionWeights.length !== 5 || body.optionWeights.some((weight) => !isValidOptionWeight(weight)))) return 'Isi lima bobot per tryout yang valid.';
  if (body.positionIds !== undefined && (!Array.isArray(body.positionIds) || body.positionIds.some((id) => !Number.isSafeInteger(id) || id <= 0 || id > 2147483647))) return 'Jabatan soal tidak valid.';
  return null;
}
