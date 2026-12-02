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
  default: ({ value, onChange }: { value: number[]; onChange: (ids: number[]) => void }) => <select aria-label="Jabatan SKB" value={String(value[0] ?? 'none')} onChange={(event) => onChange(event.target.value === 'none' ? [] : [Number(event.target.value)])}><option value="none">Belum ditentukan</option><option value="1">Perawat</option><option value="2">Analis</option></select>,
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
  function fillQuestion() {
    fireEvent.change(screen.getByLabelText('Pertanyaan'), { target: { value: 'Pertanyaan baru' } });
    for (const label of ['A', 'B', 'C', 'D', 'E']) fireEvent.change(screen.getByLabelText(`Pilihan ${label}`), { target: { value: `Jawaban ${label}` } });
  }

  it('requires acknowledging shared edits and preserves custom per-tryout weights', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm tryout={tryout} question={question} pending={false} onSave={save} onClose={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Simpan Perubahan' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Kunci jawaban'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /^Saya memahami/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ correctAnswer: 1, optionWeights: [9, 2, 1, 0, 0], usages: ['SKD'], question: 'Pertanyaan bersama' }));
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
  });

  it('defaults to SKB without categories and includes the tryout position', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm tryout={{ ...tryout, type: 'SKB', positionId: 1 }} pending={false} onSave={save} onClose={vi.fn()} />);
    expect(screen.getByLabelText('Tipe soal')).toHaveValue('SKB');
    expect(screen.queryByLabelText('Kategori soal')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Jabatan SKB')).toHaveValue('1');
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
    expect(screen.queryByLabelText('Kategori soal')).not.toBeInTheDocument();
    fillQuestion();
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Soal' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ category: 'SKB', usages: ['SKB'], topicId: null, positionIds: [1] }));
  });

  it('preserves existing shared usages and multiple positions without implicit reclassification', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm tryout={tryout} question={{ ...question, usages: ['SKD', 'SKB'], positionIds: [1, 2] }} pending={false} onSave={save} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('checkbox', { name: /^Saya memahami/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ category: 'TWK', usages: ['SKD', 'SKB'], positionIds: [1, 2] }));
  });

  it('preserves the stored category when editing an existing categorized SKB question', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm tryout={{ ...tryout, type: 'SKB' }} question={{ ...question, usages: ['SKB'], topicId: 11, positionIds: [1, 2] }} pending={false} onSave={save} onClose={vi.fn()} />);
    expect(screen.queryByLabelText('Kategori soal')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: /^Saya memahami/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ category: 'TWK', usages: ['SKB'], topicId: 11, positionIds: [1, 2] }));
  });

  it('saves one position after explicitly selecting a different SKB position', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm tryout={{ ...tryout, type: 'SKB' }} question={{ ...question, usages: ['SKB'], positionIds: [1, 2] }} pending={false} onSave={save} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Jabatan SKB'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /^Saya memahami/ }));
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

  it('prefills duplicate contents, labels, images and base weights without requiring shared-edit confirmation', () => {
    const save = vi.fn();
    render(<TryoutQuestionForm question={{ ...question, optionWeights: undefined, questionImage: 'https://example.com/question.png', explanationImage: 'https://example.com/explanation.png', positionIds: [1, 2] }} duplicate pending={false} onSave={save} onClose={vi.fn()} />);
    expect(screen.queryByRole('checkbox', { name: /^Saya memahami/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Duplikat' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ question: 'Pertanyaan bersama', questionImage: 'https://example.com/question.png', explanationImage: 'https://example.com/explanation.png', positionIds: [1, 2], optionWeights: [9, 0, 0, 0, 0], confirmSharedEdit: false }));
  });
});
