'use client';

import { useState, useEffect } from 'react';
import { toast } from 'sonner';

import type { BankAccount } from '@/lib/types';
import { useLogoConfig, useAdminBanks, useCreateBank, useUpdateBank, useDeleteBank } from '@/hooks/useTryoutQueries';
import { useAppStore } from '@/store/useAppStore';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Card, Modal } from '@/components/ui';

function BankCard({
  bank,
  onUpdated,
  onDeleted,
}: {
  bank: BankAccount;
  onUpdated: () => void;
  onDeleted: () => void;
}) {
  const updateBank = useUpdateBank();
  const deleteBank = useDeleteBank();

  const [bankName, setBankName] = useState(bank.bankName ?? '');
  const [accountNumber, setAccountNumber] = useState(bank.accountNumber ?? '');
  const [accountHolder, setAccountHolder] = useState(bank.accountHolder ?? '');
  const [isActive, setIsActive] = useState(Boolean(bank.isActive));
  const [showConfirm, setShowConfirm] = useState(false);

  const save = () => {
    if (!bankName.trim() || !accountNumber.trim() || !accountHolder.trim()) return;
    updateBank.mutate(
      { id: bank.id, bankName: bankName.trim(), accountNumber: accountNumber.trim(), accountHolder: accountHolder.trim(), isActive },
      { onSuccess: () => onUpdated() }
    );
  };

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-4 border border-gray-100 rounded-xl bg-gray-50">
        <div>
          <label className="text-xs font-bold text-gray-500 block mb-1">Nama Bank</label>
          <input value={bankName} onChange={(e) => setBankName(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm font-bold" />
        </div>
        <div>
          <label className="text-xs font-bold text-gray-500 block mb-1">Nomor Rekening</label>
          <input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm font-mono" />
        </div>
        <div className="sm:col-span-1">
          <label className="text-xs font-bold text-gray-500 block mb-1">Atas Nama</label>
          <input value={accountHolder} onChange={(e) => setAccountHolder(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" />
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex items-center gap-1 text-xs font-semibold text-gray-600 cursor-pointer">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="w-4 h-4" /> Aktif
          </label>
          <Button variant="primary" size="sm" onClick={save} disabled={updateBank.isPending}>
            {updateBank.isPending ? '...' : '💾'}
          </Button>
          <Button variant="danger" size="sm" onClick={() => setShowConfirm(true)}>🗑️</Button>
        </div>
      </div>

      {showConfirm && (
        <Modal open onClose={() => setShowConfirm(false)} title="Hapus Rekening?" width={400}>
          <p className="text-sm text-gray-600 mb-4">
            Yakin ingin menghapus <strong>{bank.bankName} - {bank.accountNumber}</strong>?
            Rekening akan disembunyikan dari halaman pembayaran.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowConfirm(false)}>Batal</Button>
            <Button variant="danger" size="sm" onClick={() => deleteBank.mutate(bank.id, { onSuccess: () => { setShowConfirm(false); onDeleted(); } })} disabled={deleteBank.isPending}>
              {deleteBank.isPending ? 'Menghapus...' : 'Hapus'}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

/* ── Tryout list card ──────────────────────────────────────────── */
export default function SettingsPage() {
  const { fetchLogoConfig } = useAppStore();

  // Load DB config on mount so brand colors (CSS vars) apply on hard refresh
  useEffect(() => {
    fetchLogoConfig();
  }, [fetchLogoConfig]);
  const { data: banks = [], isFetching: loadingBanks, error: banksError } = useAdminBanks();

  const [showCreateBank, setShowCreateBank] = useState(false);
  const [msg, setMsg] = useState('');

  const showMsg = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(''), 2500);
  };

  const isLoading = loadingBanks;

  if (isLoading) {
    return (
      <div>
        <h2 className="font-black text-xl sm:text-2xl text-brand mb-1">⚙️ Pengaturan</h2>
        <p className="text-gray-400 text-sm mb-6">Kelola tampilan web dan rekening pembayaran.</p>
        <div className="bg-white border border-gray-200 rounded-xl p-4 flex items-center gap-2 text-gray-400 text-sm">
          <span className="inline-block w-4 h-4 border-2 border-gray-300 border-t-blue-500 rounded-full animate-spin" />
          Memuat data...
        </div>
      </div>
    );
  }

  return (
    <div>
      <h2 className="font-black text-xl sm:text-2xl text-brand mb-1">⚙️ Pengaturan</h2>
      <p className="text-gray-400 text-sm mb-6">
        Kelola tampilan web dan rekening pembayaran.
      </p>

      {msg && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-3 mb-5 font-bold text-green-700 text-sm">{msg}</div>
      )}

      {banksError && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-3 mb-4 font-bold text-red-700 text-sm">
          Gagal memuat data.
        </div>
      )}

      <BrandColorsCard />

      {/* ── Bank Accounts Section ─────────────────────────────── */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <h3 className="font-extrabold text-base text-brand">🏦 Rekening Pembayaran</h3>
          <div className="flex gap-2">
            <Button variant="gold" size="sm" onClick={() => { setMsg(''); setShowCreateBank(true); }}>
              + Tambah Rekening
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {banks.length === 0 && (
            <p className="text-sm text-gray-400 text-center py-6">Belum ada rekening.</p>
          )}
          {banks.map((b) => (
            <BankCard
              key={b.id}
              bank={b}
              onUpdated={() => showMsg('✅ Rekening berhasil diperbarui')}
              onDeleted={() => showMsg('✅ Rekening berhasil dihapus')}
            />
          ))}
        </div>

        {/* Inline create bank */}
        <InlineBankCreate
          open={showCreateBank}
          onCancel={() => setShowCreateBank(false)}
          onCreated={() => { setShowCreateBank(false); showMsg('✅ Rekening berhasil ditambahkan'); }}
        />
      </Card>
    </div>
  );
}

/* ── Brand Colors Card ──────────────────────────────────────────── */
function BrandColorsCard() {
  const { data: logoConfig } = useLogoConfig();
  const { syncLogoConfig, fetchLogoConfig } = useAppStore();
  const queryClient = useQueryClient();

  // User overrides (null = not yet edited, fall back to DB/default)
  const [userPrimary, setUserPrimary] = useState<string | null>(null);
  const [userSecondary, setUserSecondary] = useState<string | null>(null);
  const [userDark, setUserDark] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const themePrimary = userPrimary ?? logoConfig?.themePrimary ?? '#1B3A6B';
  const themeSecondary = userSecondary ?? logoConfig?.themeSecondary ?? '#2563EB';
  const themeDark = userDark ?? logoConfig?.themeDark ?? '#0C1E45';

  const presets = [
    { name: 'Zona ASN Kesehatan Default', primary: '#1B3A6B', secondary: '#2563EB', dark: '#0C1E45' },
    { name: 'Hijau', primary: '#065F46', secondary: '#10B981', dark: '#022C22' },
    { name: 'Ungu', primary: '#5B21B6', secondary: '#8B5CF6', dark: '#2E1065' },
    { name: 'Merah', primary: '#991B1B', secondary: '#EF4444', dark: '#450A0A' },
  ];

  const handleSave = async () => {
    setSaving(true);
    try {
      const { setLogoConfig } = useAppStore.getState();
      setLogoConfig((prev) => ({
        ...prev,
        themePrimary,
        themeSecondary,
        themeDark,
      }));
      const ok = await syncLogoConfig();
      if (ok) {
        await fetchLogoConfig();
        queryClient.invalidateQueries({ queryKey: ['logo-config'] });
        setUserPrimary(null);
        setUserSecondary(null);
        setUserDark(null);
        toast.success('Warna brand berhasil disimpan!');
      } else {
        toast.error('Gagal menyimpan konfigurasi.');
      }
    } catch {
      toast.error('Gagal menyimpan konfigurasi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
        <h3 className="font-extrabold text-base text-brand">🎨 Warna Brand</h3>
        <Button variant="primary" size="sm" onClick={handleSave} disabled={saving}>
          {saving ? '⏳ Menyimpan…' : '💾 Simpan'}
        </Button>
      </div>

      <p className="text-xs text-gray-400 mb-5">
        Ubah warna utama yang digunakan di seluruh halaman. Perubahan langsung terlihat setelah disimpan.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 mb-5">
        {/* Primary Color */}
        <div>
          <label className="text-xs font-bold text-gray-500 block mb-1">Warna Primer</label>
          <div className="flex gap-1.5 items-center">
            <input
              type="color"
              value={themePrimary}
              onChange={(e) => setUserPrimary(e.target.value)}
              className="w-10 h-10 rounded cursor-pointer border border-gray-300 p-0.5 flex-shrink-0"
            />
            <input
              value={themePrimary}
              onChange={(e) => setUserPrimary(e.target.value)}
              className="flex-1 min-w-0 px-2 py-1.5 border border-gray-200 rounded-lg text-xs font-mono"
            />
          </div>
        </div>

        {/* Secondary Color */}
        <div>
          <label className="text-xs font-bold text-gray-500 block mb-1">Warna Sekunder</label>
          <div className="flex gap-1.5 items-center">
            <input
              type="color"
              value={themeSecondary}
              onChange={(e) => setUserSecondary(e.target.value)}
              className="w-10 h-10 rounded cursor-pointer border border-gray-300 p-0.5 flex-shrink-0"
            />
            <input
              value={themeSecondary}
              onChange={(e) => setUserSecondary(e.target.value)}
              className="flex-1 min-w-0 px-2 py-1.5 border border-gray-200 rounded-lg text-xs font-mono"
            />
          </div>
        </div>

        {/* Dark Color */}
        <div>
          <label className="text-xs font-bold text-gray-500 block mb-1">Warna Gelap</label>
          <div className="flex gap-1.5 items-center">
            <input
              type="color"
              value={themeDark}
              onChange={(e) => setUserDark(e.target.value)}
              className="w-10 h-10 rounded cursor-pointer border border-gray-300 p-0.5 flex-shrink-0"
            />
            <input
              value={themeDark}
              onChange={(e) => setUserDark(e.target.value)}
              className="flex-1 min-w-0 px-2 py-1.5 border border-gray-200 rounded-lg text-xs font-mono"
            />
          </div>
        </div>
      </div>

      {/* Live preview strip */}
      <div className="mb-5">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">👁 Preview</p>
        <div className="flex flex-col sm:flex-row gap-2">
          {/* Primary swatch */}
          <div
            className="flex-1 rounded-xl p-4 flex flex-col gap-1.5"
            style={{ background: `linear-gradient(135deg, ${themePrimary}, ${themeSecondary})` }}
          >
            <span className="text-xs text-white/60 font-bold">Gradient Hero</span>
            <span className="text-sm font-extrabold text-white">Judul Halaman</span>
            <span className="text-[10px] text-white/70">Subjudul dan deskripsi konten</span>
          </div>
          {/* Dark swatch */}
          <div
            className="sm:w-32 rounded-xl p-4 flex flex-col gap-1.5"
            style={{ background: `linear-gradient(180deg, ${themeDark}, ${themePrimary})` }}
          >
            <span className="text-[10px] text-white/50 font-bold">Sidebar</span>
            <div className="flex flex-col gap-1">
              <div className="h-1.5 rounded bg-white/15 w-full" />
              <div className="h-1.5 rounded bg-white/10 w-3/4" />
              <div className="h-1.5 rounded bg-white/10 w-1/2" />
            </div>
          </div>
          {/* Button swatch */}
          <div className="sm:w-28 rounded-xl border border-gray-100 p-3 flex flex-col gap-1.5 items-center justify-center">
            <span className="text-[10px] text-gray-400 font-bold">Button</span>
            <div
              className="px-3 py-1.5 rounded-lg text-xs font-bold text-white"
              style={{ background: `linear-gradient(135deg, ${themePrimary}, ${themeSecondary})` }}
            >
              CTA
            </div>
            <div
              className="px-3 py-1 rounded-lg text-[10px] font-bold border"
              style={{ borderColor: themePrimary, color: themePrimary }}
            >
              Outline
            </div>
          </div>
        </div>
      </div>

      {/* Presets */}
      <div>
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">
          🎨 Preset Cepat
        </p>
        <div className="flex gap-2 flex-wrap">
          {presets.map((p) => (
            <button
              key={p.name}
              onClick={() => {
                setUserPrimary(p.primary);
                setUserSecondary(p.secondary);
                setUserDark(p.dark);
              }}
              className="px-3 py-1.5 border border-gray-200 rounded-full text-xs font-bold bg-white cursor-pointer hover:border-blue-400 transition-colors"
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>
    </Card>
  );
}

/* ── Inline bank create ────────────────────────────────────────── */
function InlineBankCreate({ open, onCancel, onCreated }: { open: boolean; onCancel: () => void; onCreated: () => void }) {
  const createBank = useCreateBank();

  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolder, setAccountHolder] = useState('CV. FIX ASN INDONESIA');
  const [isActive, setIsActive] = useState(true);

  if (!open) return null;

  const save = () => {
    if (!bankName.trim() || !accountNumber.trim() || !accountHolder.trim()) return;
    createBank.mutate(
      { bankName: bankName.trim(), accountNumber: accountNumber.trim(), accountHolder: accountHolder.trim(), isActive },
      {
        onSuccess: () => {
          setBankName('');
          setAccountNumber('');
          setAccountHolder('CV. FIX ASN INDONESIA');
          setIsActive(true);
          onCreated();
        },
      }
    );
  };

  return (
    <div className="mt-4 border border-amber-200 rounded-xl bg-amber-50 p-4">
      <div className="font-bold text-sm text-amber-700 mb-3">Rekening Baru</div>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div>
          <label className="text-xs font-bold text-gray-500 block mb-1">Nama Bank</label>
          <input value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="BCA" className="w-full px-3 py-2 border border-amber-200 rounded-lg text-sm font-bold" />
        </div>
        <div>
          <label className="text-xs font-bold text-gray-500 block mb-1">Nomor Rekening</label>
          <input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} placeholder="1234567890" className="w-full px-3 py-2 border border-amber-200 rounded-lg text-sm font-mono" />
        </div>
        <div className="sm:col-span-1">
          <label className="text-xs font-bold text-gray-500 block mb-1">Atas Nama</label>
          <input value={accountHolder} onChange={(e) => setAccountHolder(e.target.value)} className="w-full px-3 py-2 border border-amber-200 rounded-lg text-sm" />
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex items-center gap-1 text-xs font-semibold text-gray-600 cursor-pointer">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="w-4 h-4" /> Aktif
          </label>
          <Button variant="primary" size="sm" onClick={save} disabled={createBank.isPending}>
            {createBank.isPending ? 'Menyimpan...' : 'Simpan'}
          </Button>
          <Button variant="outline" size="sm" onClick={onCancel}>Batal</Button>
        </div>
      </div>
      {createBank.error && <div className="text-xs text-red-600 bg-red-50 p-2 rounded-lg mt-2">{createBank.error.message}</div>}
    </div>
  );
}
