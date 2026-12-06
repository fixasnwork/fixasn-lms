import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import TryoutQuestionForm from './TryoutQuestionForm';
import type { Question, Tryout } from '@/lib/types';

vi.mock('@/hooks/useQuestionTopics', () => ({ useQuestionTopics: () => ({ data: [{ id: 11, category: 'TWK', name: 'Pancasila' }, { id: 12, category: 'SKB', name: 'Kompetensi bidang' }], isError: false }) }));
vi.mock('@/hooks/usePositions', () => ({ usePositions: () => ({ data: [{ id: 1, name: 'Perawat', isActive: true }, { id: 2, name: 'Analis', isActive: true }], isPending: false, isError: false }) }));
vi.mock('@/components/admin/ImageUpload', () => ({ default: () => null }));
vi.mock('./QuestionTopicSelect', () => ({
  default: ({ value, onChange, options }: { value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) => <select aria-label="Topik soal" value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>,
}));
vi.mock('./QuestionPositionSelect', () => ({
  default: ({ value, onChange, multiple }: { value: number[]; onChange: (ids: number[]) => void; multiple?: boolean }) => <select aria-label="Jabatan SKB" multiple={multiple} value={multiple ? value.map(String) : String(value[0] ?? 'none')} onChange={(event) => onChange([...event.target.selectedOptions].map((option) => Number(option.value)).filter(Boolean))}><option value="1">Perawat</option><option value="2">Analis</option></select>,
}));
vi.mock('@/components/admin/AdminSelect', () => ({
  default: ({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) => <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>,
}));

const tryout: Tryout = { id: 7, name: 'Tryout Tujuh', type: 'SKD', isTrial: false, durationMin: 100, sortOrder: 0, startDate: null, endDate: null, questions: [], createdAt: '', updatedAt: '' };
const question: Question = {
  id: 8, category: 'TWK', usages: ['SKD'], positionIds: [], topicId: null, question: 'Pertanyaan bersama', questionImage: null,
  correctAnswer: 0, explanation: 'Pembahasan', explanationImage: null, createdAt: '', updatedAt: '', optionWeights: [9, 2, 1, 0, 0],
  options: Array.from({ length: 5 }, (_, index) => ({ id: index + 1, questionId: 8, optionIndex: index, optionText: `Jawaban ${index}`, optionImage: null, tkpValue: index === 0 ? 9 : 0 })),
};

describe('TryoutQuestionForm', () => {
  it.each([[], [3], [3, 2, 1, 0, 0, 0]].map((optionWeights) => ({ optionWeights })))('initializes all five option scores when stored link weights are incomplete: $optionWeights', ({ optionWeights }) => {
    const save = vi.fn();
    render(<TryoutQuestionForm tryout={tryout} question={{ ...question, optionWeights }} pending={false} onSave={save} onClose={vi.fn()} />);
    expect(screen.getByLabelText('Bobot A')).toHaveValue(9);
    for (const label of ['B', 'C', 'D', 'E']) expect(screen.getByLabelText(`Bobot ${label}`)).toHaveValue(0);
    fireEvent.change(screen.getByLabelText('Bobot E'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({
      optionWeights: [9, 0, 0, 0, 2],
      options: expect.arrayContaining([expect.objectContaining({ optionIndex: 4, tkpValue: 2 })]),
    }));
  });

  it('edits a bank question with empty link weights using its base option weights', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm question={{ ...question, optionWeights: [] }} pending={false} onSave={save} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Pertanyaan'), { target: { value: 'Pertanyaan diperbarui' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ question: 'Pertanyaan diperbarui', optionWeights: [9, 0, 0, 0, 0] }));
  });

  it('preserves an explicit complete array of zero scores', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm tryout={tryout} question={{ ...question, optionWeights: [0, 0, 0, 0, 0] }} pending={false} onSave={save} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ optionWeights: [0, 0, 0, 0, 0] }));
  });

  function fillQuestion() {
    fireEvent.change(screen.getByLabelText('Pertanyaan'), { target: { value: 'Pertanyaan baru' } });
    for (const label of ['A', 'B', 'C', 'D', 'E']) fireEvent.change(screen.getByLabelText(`Pilihan ${label}`), { target: { value: `Jawaban ${label}` } });
  }

  it('shows the shared-edit warning and saves without a checkbox while preserving custom weights', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm tryout={tryout} question={question} pending={false} onSave={save} onClose={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Simpan Perubahan' })).toBeEnabled();
    expect(screen.getByText(/Soal ini akan berubah di semua tryout/)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Kunci jawaban'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ confirmSharedEdit: true, correctAnswer: 1, optionWeights: [9, 2, 1, 0, 0], usages: ['SKD'], question: 'Pertanyaan bersama' }));
  });

  it('moves default weights to the new key when creating a question', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm tryout={tryout} pending={false} onSave={save} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Pertanyaan'), { target: { value: 'Pertanyaan baru' } });
    for (const label of ['A', 'B', 'C', 'D', 'E']) fireEvent.change(screen.getByLabelText(`Pilihan ${label}`), { target: { value: `Jawaban ${label}` } });
    fireEvent.change(screen.getByLabelText('Kunci jawaban'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Soal' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ correctAnswer: 1, optionWeights: [0, 1, 0, 0, 0] }));
  });

  it('rejects incomplete manual questions before calling the API', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm tryout={tryout} pending={false} onSave={save} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Soal' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Soal wajib memiliki teks atau gambar.');
    expect(save).not.toHaveBeenCalled();
  });

  it('defaults to SKD with category and matching topics, without a position control', () => {
    render(<TryoutQuestionForm tryout={tryout} pending={false} onSave={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByLabelText('Tipe soal')).toHaveValue('SKD');
    expect(screen.getByLabelText('Kategori soal')).toHaveValue('TWK');
    expect(screen.queryByLabelText('Jabatan SKB')).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Pancasila' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Kompetensi bidang' })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'SKD + SKB' })).not.toBeInTheDocument();
  });

  it('defaults to the SKB category and includes the tryout position', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm tryout={{ ...tryout, type: 'SKB', positionId: 1 }} pending={false} onSave={save} onClose={vi.fn()} />);
    expect(screen.getByLabelText('Tipe soal')).toHaveValue('SKB');
    expect(screen.getByLabelText('Kategori soal')).toHaveValue('SKB');
    expect(screen.getByLabelText('Jabatan SKB')).toHaveValue(['1']);
    expect(screen.queryByRole('option', { name: 'Pancasila' })).not.toBeInTheDocument();
    fillQuestion();
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Soal' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ category: 'SKB', usages: ['SKB'], positionIds: [1], optionWeights: [5, 0, 0, 0, 0] }));
  });

  it('resets stale topic and category selections when switching types', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm tryout={{ ...tryout, type: 'SKB', positionId: 1 }} pending={false} onSave={save} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Tipe soal'), { target: { value: 'SKD' } });
    fireEvent.change(screen.getByLabelText('Topik soal'), { target: { value: '11' } });
    fireEvent.change(screen.getByLabelText('Tipe soal'), { target: { value: 'SKB' } });
    expect(screen.getByLabelText('Topik soal')).toHaveValue('none');
    expect(screen.getByLabelText('Kategori soal')).toHaveValue('SKB');
    fillQuestion();
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Soal' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ category: 'SKB', usages: ['SKB'], topicId: null, positionIds: [1] }));
  });

  it('preserves existing shared usages and multiple positions without implicit reclassification', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm tryout={tryout} question={{ ...question, usages: ['SKD', 'SKB'], positionIds: [1, 2] }} pending={false} onSave={save} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ category: 'TWK', usages: ['SKD', 'SKB'], positionIds: [1, 2] }));
  });

  it('preserves the stored category when editing an existing categorized SKB question', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm tryout={{ ...tryout, type: 'SKB' }} question={{ ...question, usages: ['SKB'], topicId: 11, positionIds: [1, 2] }} pending={false} onSave={save} onClose={vi.fn()} />);
    expect(screen.getByLabelText('Kategori soal')).toHaveValue('SKB');
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ category: 'TWK', usages: ['SKB'], topicId: 11, positionIds: [1, 2] }));
  });

  it('saves one position after explicitly selecting a different SKB position', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm tryout={{ ...tryout, type: 'SKB' }} question={{ ...question, usages: ['SKB'], positionIds: [1, 2] }} pending={false} onSave={save} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Jabatan SKB'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ positionIds: [2] }));
  });

  it('creates SKB questions in the global bank without requiring a target tryout', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm pending={false} onSave={save} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Tipe soal'), { target: { value: 'SKB' } });
    fillQuestion();
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Soal' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ category: 'SKB', usages: ['SKB'], optionWeights: [5, 0, 0, 0, 0] }));
  });

  it('creates an SKB question with multiple position labels and only SKB topics', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm pending={false} onSave={save} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Tipe soal'), { target: { value: 'SKB' } });
    expect(screen.getByLabelText('Kategori soal')).toHaveValue('SKB');
    expect(screen.queryByRole('option', { name: 'TWK' })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Pancasila' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Topik soal'), { target: { value: '12' } });
    const positions = screen.getByLabelText('Jabatan SKB') as HTMLSelectElement;
    for (const option of positions.options) option.selected = true;
    fireEvent.change(positions);
    fillQuestion();
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Soal' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ usages: ['SKB'], category: 'SKB', topicId: 12, positionIds: [1, 2] }));
  });

  it('clears the SKB topic when switching to SKD and offers only SKD categories', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm defaultType="SKB" pending={false} onSave={save} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Topik soal'), { target: { value: '12' } });
    fireEvent.change(screen.getByLabelText('Tipe soal'), { target: { value: 'SKD' } });
    expect(screen.getByLabelText('Kategori soal')).toHaveValue('TWK');
    expect(Array.from((screen.getByLabelText('Kategori soal') as HTMLSelectElement).options, (option) => option.value)).toEqual(['TWK', 'TIU', 'TKP']);
    expect(screen.getByLabelText('Topik soal')).toHaveValue('none');
    expect(screen.queryByRole('option', { name: 'Kompetensi bidang' })).not.toBeInTheDocument();
    fillQuestion();
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Soal' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ usages: ['SKD'], category: 'TWK', topicId: null }));
  });

  it('clears a topic from a different SKD category', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm pending={false} onSave={save} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Topik soal'), { target: { value: '11' } });
    fireEvent.change(screen.getByLabelText('Kategori soal'), { target: { value: 'TIU' } });
    expect(screen.getByLabelText('Topik soal')).toHaveValue('none');
    expect(screen.queryByRole('option', { name: 'Pancasila' })).not.toBeInTheDocument();
    fillQuestion();
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Soal' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ topicId: null, category: 'TIU', usages: ['SKD'] }));
  });

  it('requires explicitly filling a key before reusing a keyless TKP question in SKB', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm question={{ ...question, category: 'TKP', correctAnswer: null, optionWeights: [5, 4, 3, 2, 1] }} pending={false} onSave={save} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Tipe soal'), { target: { value: 'SKB' } });
    expect(screen.getByLabelText('Kunci jawaban')).toHaveValue('none');
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Pilih satu kunci jawaban');
    fireEvent.change(screen.getByLabelText('Kunci jawaban'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ category: 'SKB', usages: ['SKB'], correctAnswer: 2, optionWeights: [5, 4, 3, 2, 1] }));
  });

  it('prefills duplicate contents, labels, images and base weights without requiring shared-edit confirmation', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm question={{ ...question, optionWeights: undefined, questionImage: 'https://example.com/question.png', explanationImage: 'https://example.com/explanation.png', positionIds: [1, 2] }} duplicate pending={false} onSave={save} onClose={vi.fn()} />);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Duplikat' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ question: 'Pertanyaan bersama', questionImage: 'https://example.com/question.png', explanationImage: 'https://example.com/explanation.png', positionIds: [1, 2], optionWeights: [9, 0, 0, 0, 0], confirmSharedEdit: false }));
  });
});
