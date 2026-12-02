import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SoalPage from './page';
import type { CatalogQuestion, QuestionCatalogFilters } from '@/lib/adminQuestionCatalog';
import type { AdminQuestionInput } from '@/lib/questionValidation';

const state = vi.hoisted(() => ({
  questions: [] as CatalogQuestion[], total: 21, failed: false,
  catalog: vi.fn(), save: vi.fn(), remove: vi.fn(),
}));
vi.mock('@/hooks/useAdminQuestionCatalog', () => ({
  useAdminQuestionCatalog: (filters: QuestionCatalogFilters) => {
    state.catalog(filters);
    return { data: { questions: state.questions, total: state.total, page: filters.page, pageSize: 20 }, isPending: false, isFetching: false, isError: state.failed, error: new Error('Katalog gagal dimuat'), refetch: vi.fn() };
  },
  useAdminQuestionMutations: () => ({
    save: { mutate: state.save, reset: vi.fn(), isPending: false },
    remove: { mutate: state.remove, reset: vi.fn(), isPending: false },
  }),
}));
vi.mock('@/hooks/usePositions', () => ({ usePositions: () => ({ data: [], isError: false }) }));
vi.mock('@/hooks/useQuestionTopics', () => ({ useQuestionTopics: () => ({ data: [], isError: false }) }));
vi.mock('@/components/admin/AdminSelect', () => ({
  default: ({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) => <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>,
}));
vi.mock('@/components/admin/questions/QuestionForm', () => ({
  default: ({ question, duplicate, onSave }: { question?: CatalogQuestion; duplicate?: boolean; onSave: (input: AdminQuestionInput) => void }) => <div role="dialog" aria-label={duplicate ? 'Duplikat Soal' : 'Edit Soal'}><p>{question?.question}</p><button onClick={() => onSave({ question: question?.question, category: question?.category })}>Simpan Draft</button></div>,
}));

beforeEach(() => {
  vi.clearAllMocks();
  state.failed = false;
  state.total = 21;
  const question: CatalogQuestion = {
    id: 8, category: 'TWK', usages: ['SKD'], topicId: null, positionIds: [], question: 'Pertanyaan bersama', questionImage: null,
    correctAnswer: 0, explanation: 'Pembahasan', explanationImage: null, createdAt: '', updatedAt: '',
    options: Array.from({ length: 5 }, (_, index) => ({ id: index + 1, questionId: 8, optionIndex: index, optionText: `Jawaban ${index}`, optionImage: null, tkpValue: index === 0 ? 1 : 0 })),
    linkedTryouts: [{ id: 7, name: 'Tryout Tujuh', type: 'SKD', deletedAt: null }],
  };
  state.questions = [question, { ...question, id: 9, question: 'Belum terpakai', linkedTryouts: [] }];
});

describe('Bank Soal global catalog', () => {
  it('shows all questions without selecting a package or tryout and protects used questions', async () => {
    const user = userEvent.setup();
    render(<SoalPage />);
    expect(screen.getByRole('heading', { name: 'Bank Soal' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Bank soal' })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: 'Soal #8' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Pertanyaan' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Aksi soal #8' }));
    expect(await screen.findByRole('menuitem', { name: 'Hapus soal #8' })).toHaveAttribute('aria-disabled', 'true');
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Aksi soal #9' }));
    expect(await screen.findByRole('menuitem', { name: 'Hapus soal #9' })).not.toHaveAttribute('aria-disabled', 'true');
    await user.keyboard('{Escape}');
    fireEvent.click(screen.getByRole('button', { name: 'Lihat pemakaian soal #8' }));
    expect(screen.getByRole('link', { name: 'Buka tryout Tryout Tujuh' })).toHaveAttribute('href', '/admin/tryouts/7/edit?tab=soal');
  });

  it('resets dependent filters and pagination when the type changes', () => {
    render(<SoalPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Berikutnya' }));
    expect(state.catalog).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));
    // The API already paginates: the table must not slice page two a second time.
    expect(screen.getByRole('row', { name: 'Soal #8' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filter kategori soal'), { target: { value: 'TWK' } });
    fireEvent.change(screen.getByLabelText('Filter tipe soal'), { target: { value: 'SKB' } });
    expect(state.catalog).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, category: 'all', topic: 'all', position: 'all', usage: 'SKB' }));
    expect(screen.queryByLabelText('Filter kategori soal')).not.toBeInTheDocument();
  });

  it('debounces searching and sends the search to the catalog', async () => {
    render(<SoalPage />);
    fireEvent.change(screen.getByLabelText('Cari soal'), { target: { value: 'Pancasila' } });
    await waitFor(() => expect(state.catalog).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, search: 'Pancasila' })));
  });

  it('opens complete question details from the action dropdown', async () => {
    const user = userEvent.setup();
    render(<SoalPage />);
    expect(screen.queryByRole('list', { name: 'Pilihan jawaban' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Aksi soal #8' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Detail soal #8' }));
    expect(screen.getByRole('dialog', { name: 'Detail Soal #8' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Pilihan jawaban' })).toBeInTheDocument();
    expect(screen.getByText('Kunci jawaban:')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Pembahasan' })).toBeInTheDocument();
  });

  it('saves a duplicate as a new question without reusing its source ID', async () => {
    const user = userEvent.setup();
    render(<SoalPage />);
    await user.click(screen.getByRole('button', { name: 'Aksi soal #8' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Duplikat soal #8' }));
    expect(screen.getByRole('dialog', { name: 'Duplikat Soal' })).toBeInTheDocument();
    expect(state.save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Draft' }));
    expect(state.save).toHaveBeenCalledWith({ id: undefined, input: { question: 'Pertanyaan bersama', category: 'TWK' } }, expect.any(Object));
  });

  it('requires a confirmation dialog before deleting an unused question', async () => {
    const user = userEvent.setup();
    render(<SoalPage />);
    await user.click(screen.getByRole('button', { name: 'Aksi soal #9' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Hapus soal #9' }));
    expect(state.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Hapus Soal' }));
    expect(state.remove).toHaveBeenCalledWith(9, expect.any(Object));
  });

  it('shows catalog errors and blocks editing stale results', async () => {
    const user = userEvent.setup();
    state.failed = true;
    render(<SoalPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('Katalog gagal dimuat');
    await user.click(screen.getByRole('button', { name: 'Aksi soal #8' }));
    expect(await screen.findByRole('menuitem', { name: 'Edit soal #8' })).toHaveAttribute('aria-disabled', 'true');
  });
});
