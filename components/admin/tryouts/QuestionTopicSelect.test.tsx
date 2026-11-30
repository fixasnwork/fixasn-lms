import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import QuestionTopicSelect from './QuestionTopicSelect';

const mocks = vi.hoisted(() => ({ mutate: vi.fn(), reset: vi.fn(), error: '' }));
vi.mock('@/hooks/useQuestionTopics', () => ({ useSaveQuestionTopic: () => ({ mutate: mocks.mutate, reset: mocks.reset, isPending: false, error: mocks.error ? new Error(mocks.error) : null }) }));

const options = [{ value: 'none', label: 'Belum ditentukan' }, { value: '11', label: 'Pancasila' }];

async function openCreateFromSearch() {
  const user = userEvent.setup();
  const input = screen.getByRole('combobox', { name: 'Topik soal' });
  await user.click(input);
  await user.type(input, 'Topik baru untuk ditambah');
  await user.click(await screen.findByRole('button', { name: /^Tambah topik/ }));
}
describe('QuestionTopicSelect', async () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.error = ''; });

  it('starts with an empty search and clears the selected label when reopened', async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    const { rerender } = render(<QuestionTopicSelect category="TWK" options={options} value="none" onChange={change} disabled={false} />);
    const input = screen.getByRole('combobox', { name: 'Topik soal' });
    expect(input).toHaveValue('');
    rerender(<QuestionTopicSelect category="TWK" options={options} value="11" onChange={change} disabled={false} />);
    expect(input).toHaveValue('Pancasila');
    await user.click(input);
    expect(input).toHaveValue('');
    expect(await screen.findByRole('option', { name: 'Belum ditentukan' })).toBeInTheDocument();
    await user.type(input, 'Panca');
    expect(input).toHaveValue('Panca');
    expect(change).not.toHaveBeenCalled();
  });

  it('offers creation for unmatched search text and prefills the new-topic name', async () => {
    const user = userEvent.setup();
    render(<QuestionTopicSelect category="TWK" options={options} value="none" onChange={vi.fn()} disabled={false} />);
    const input = screen.getByRole('combobox', { name: 'Topik soal' });
    await user.clear(input);
    await user.type(input, 'Kebijakan publik');
    await user.click(await screen.findByRole('button', { name: 'Tambah topik “Kebijakan publik”' }));
    expect(screen.getByRole('dialog', { name: 'Tambah Topik Baru' })).toBeInTheDocument();
    expect(screen.getByLabelText('Nama topik')).toHaveValue('Kebijakan publik');
  });

  it('creates and selects the topic without submitting or resetting the enclosing question form', async () => {
    const change = vi.fn();
    const submitQuestion = vi.fn((event) => event.preventDefault());
    render(<form onSubmit={submitQuestion}><input aria-label="Draft pertanyaan" defaultValue="Pertanyaan belum disimpan" /><QuestionTopicSelect category="SKB" options={[options[0]]} value="none" onChange={change} disabled={false} /></form>);
    await openCreateFromSearch();
    fireEvent.change(screen.getByLabelText('Nama topik'), { target: { value: '  Kompetensi   Perawat  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Topik' }));
    expect(mocks.mutate).toHaveBeenCalledWith({ category: 'SKB', name: 'Kompetensi Perawat' }, expect.any(Object));
    act(() => mocks.mutate.mock.calls[0][1].onSuccess({ id: 99, category: 'SKB', name: 'Kompetensi Perawat' }));
    expect(change).toHaveBeenCalledWith('99');
    expect(submitQuestion).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Draft pertanyaan')).toHaveValue('Pertanyaan belum disimpan');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('selects an existing topic instead of creating a normalized duplicate', async () => {
    const change = vi.fn();
    render(<QuestionTopicSelect category="TWK" options={options} value="none" onChange={change} disabled={false} />);
    await openCreateFromSearch();
    fireEvent.change(screen.getByLabelText('Nama topik'), { target: { value: '  pancasila  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Topik' }));
    expect(change).toHaveBeenCalledWith('11');
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it('retains the name draft and current topic after a creation error', async () => {
    const change = vi.fn();
    const node = <QuestionTopicSelect category="TWK" options={options} value="11" onChange={change} disabled={false} />;
    const { rerender } = render(node);
    await openCreateFromSearch();
    fireEvent.change(screen.getByLabelText('Nama topik'), { target: { value: 'Topik baru' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Topik' }));
    mocks.error = 'Gagal menyimpan topik.';
    rerender(<QuestionTopicSelect category="TWK" options={options} value="11" onChange={change} disabled={false} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Gagal menyimpan topik.');
    expect(screen.getByLabelText('Nama topik')).toHaveValue('Topik baru');
    expect(change).not.toHaveBeenCalled();
  });
});
