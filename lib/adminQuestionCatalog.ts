import type { Question, TryoutType } from '@/lib/types';

export interface QuestionUsage {
  id: number;
  name: string;
  type: TryoutType;
  deletedAt: string | null;
}

export interface CatalogQuestion extends Question {
  linkedTryouts: QuestionUsage[];
}

export interface QuestionCatalogFilters {
  page: number;
  search: string;
  usage: string;
  category: string;
  position: string;
  topic: string;
}

export interface QuestionCatalogResponse {
  questions: CatalogQuestion[];
  total: number;
  page: number;
  pageSize: number;
}
