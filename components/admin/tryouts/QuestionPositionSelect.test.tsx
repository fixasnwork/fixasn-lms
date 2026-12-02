import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import QuestionPositionSelect from './QuestionPositionSelect';

const mocks = vi.hoisted(() => ({ mutate: vi.fn(), reset: vi.fn() }));
vi.mock('@/hooks/usePositions', () => ({ useSavePosition: () => ({ mutate: mocks.mutate, reset: mocks.reset, isPending: false, error: null }) }));

async function openCreateFromSearch() {
  const user = userEvent.setup();
  const input = screen.getByRole('combobox', { name: 'Jabatan SKB' });
  await user.click(input);
  await user.type(input, 'Jabatan baru untuk ditambah');
  await user.click(await screen.findByRole('button', { name: /^Tambah jabatan/ }));
}
describe('QuestionPositionSelect', async () => {
  beforeEach(() => vi.clearAllMocks());

  it('offers creation from an unmatched search and prefills the position name', async () => {
    const user = userEvent.setup();
    render(<QuestionPositionSelect positions={[]} value={[]} onChange={vi.fn()} disabled={false} />);
    await user.type(screen.getByRole('combobox', { name: 'Jabatan SKB' }), 'Analis Kebijakan');
    await user.click(await screen.findByRole('button', { name: 'Tambah jabatan “Analis Kebijakan”' }));
    expect(screen.getByRole('dialog', { name: 'Tambah Jabatan SKB' })).toBeInTheDocument();
    expect(screen.getByLabelText('Nama jabatan')).toHaveValue('Analis Kebijakan');
  });

  it('creates and selects one position without submitting the question form', async () => {
    const change = vi.fn();
    const submit = vi.fn((event) => event.preventDefault());
    render(<form onSubmit={submit}><input aria-label="Draft pertanyaan" defaultValue="Pertanyaan belum disimpan" /><QuestionPositionSelect positions={[]} value={[]} onChange={change} disabled={false} /></form>);
    await openCreateFromSearch();
    fireEvent.change(screen.getByLabelText('Nama jabatan'), { target: { value: '  Analis   Kebijakan  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Jabatan' }));
    expect(mocks.mutate).toHaveBeenCalledWith({ name: 'Analis Kebijakan' }, expect.any(Object));
    act(() => mocks.mutate.mock.calls[0][1].onSuccess({ id: 9, name: 'Analis Kebijakan', isActive: true }));
    expect(change).toHaveBeenCalledWith([9]);
    expect(submit).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Draft pertanyaan')).toHaveValue('Pertanyaan belum disimpan');
  });

  it('selects an existing active position instead of creating a duplicate', async () => {
    const change = vi.fn();
    render(<QuestionPositionSelect positions={[{ id: 1, name: 'Perawat', isActive: true }]} value={[]} onChange={change} disabled={false} />);
    await openCreateFromSearch();
    fireEvent.change(screen.getByLabelText('Nama jabatan'), { target: { value: ' perawat ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Jabatan' }));
    expect(change).toHaveBeenCalledWith([1]);
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it('keeps inactive positions unavailable for new selections', async () => {
    const change = vi.fn();
    render(<QuestionPositionSelect positions={[{ id: 1, name: 'Perawat', isActive: false }]} value={[]} onChange={change} disabled={false} />);
    await openCreateFromSearch();
    fireEvent.change(screen.getByLabelText('Nama jabatan'), { target: { value: 'Perawat' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Jabatan' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Jabatan sudah ada dan nonaktif.');
    expect(change).not.toHaveBeenCalled();
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it('adds and removes individual labels in multiple mode without replacing other selections', async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    function Controlled() {
      const [ids, setIds] = useState([1]);
      return <QuestionPositionSelect multiple positions={[{ id: 1, name: 'Perawat', isActive: true }, { id: 2, name: 'Analis', isActive: true }]} value={ids} disabled={false} onChange={(next) => { change(next); setIds(next); }} />;
    }
    render(<Controlled />);
    await user.click(screen.getByRole('combobox', { name: 'Jabatan SKB' }));
    await user.click(await screen.findByRole('option', { name: 'Analis' }));
    expect(change).toHaveBeenLastCalledWith([1, 2]);
    expect(screen.getByRole('button', { name: 'Hapus jabatan Perawat' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hapus jabatan Analis' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Hapus jabatan Perawat' }));
    expect(change).toHaveBeenLastCalledWith([2]);
    await user.click(screen.getByRole('combobox', { name: 'Jabatan SKB' }));
    await user.click(await screen.findByRole('option', { name: 'Belum ditentukan' }));
    expect(change).toHaveBeenLastCalledWith([]);
  });

  it('appends newly created labels in multiple mode and retains existing labels', async () => {
    const change = vi.fn();
    render(<QuestionPositionSelect multiple positions={[{ id: 1, name: 'Perawat', isActive: true }]} value={[1]} onChange={change} disabled={false} />);
    await openCreateFromSearch();
    fireEvent.change(screen.getByLabelText('Nama jabatan'), { target: { value: 'Analis' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Jabatan' }));
    act(() => mocks.mutate.mock.calls[0][1].onSuccess({ id: 2, name: 'Analis', isActive: true }));
    expect(change).toHaveBeenCalledWith([1, 2]);
  });

  it('preserves inactive selected labels and blocks removing them while disabled', () => {
    const change = vi.fn();
    render(<QuestionPositionSelect multiple positions={[{ id: 1, name: 'Perawat', isActive: false }]} value={[1]} onChange={change} disabled />);
    expect(screen.getByRole('button', { name: 'Hapus jabatan Perawat (Nonaktif)' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Hapus jabatan Perawat (Nonaktif)' }));
    expect(change).not.toHaveBeenCalled();
  });
});
