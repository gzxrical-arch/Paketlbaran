import React, { useEffect, useState } from 'react';
import { Check, Search, Trash2 } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import {
  byId,
  getAccountName,
  getAccounts,
  getBalance,
  getPaketName,
  rp,
  sum,
  today,
} from '../lib/finance';
import type { AppDataState, AuthUser, PaymentStatus } from '../types';
import {
  btnDangerCls,
  btnPrimaryCls,
  Card,
  ConfirmDialog,
  FormError,
  inputCls,
  selectCls,
  StatTile,
  StatusText,
} from './ui';

export function SaldoKasView({
  state,
  onStateChange,
}: {
  state: AppDataState;
  onStateChange: (next: AppDataState) => void;
}) {
  const [n, setN] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; n: string } | null>(null);
  const accounts = getAccounts(state);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!n.trim()) {
      setErr('Nama rekening wajib diisi.');
      return;
    }
    try {
      const next = await api.createBank(n.trim());
      onStateChange(next);
      setN('');
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : 'Gagal menambah rekening.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setActionErr(null);
    try {
      const next = await api.deleteBank(deleteTarget.id);
      onStateChange(next);
    } catch (error) {
      setActionErr(error instanceof ApiError ? error.message : 'Rekening sudah dipakai transaksi, tidak bisa dihapus.');
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <Card title="Input Nama Bank / Rekening">
        <form onSubmit={handleAdd} className="space-y-4">
          <label className="block max-w-md text-xs font-medium text-slate-600 dark:text-slate-300">
            Nama Bank / No. Rekening
            <input
              type="text"
              value={n}
              onChange={(e) => setN(e.target.value)}
              placeholder="Contoh: BCA 1234567890"
              className={inputCls}
            />
          </label>
          <FormError message={err} />
          <button type="submit" className={btnPrimaryCls}>
            Simpan Rekening
          </button>
        </form>
      </Card>

      <Card title="Jumlah Kas & Saldo Rekening">
        <FormError message={actionErr} />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Cash / Bank</th>
                <th className="py-2.5 pr-4 text-right">Jumlah Kas</th>
                <th className="py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {accounts.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">{a.n}</td>
                  <td className="font-mono-num py-2.5 pr-4 text-right font-semibold text-slate-900 dark:text-slate-100">
                    {rp(getBalance(state, a.id))}
                  </td>
                  <td className="py-2.5 text-right">
                    {a.id !== 'cash' ? (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(a)}
                        className={btnDangerCls}
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        <span>Hapus</span>
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">Akun utama</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Rekening"
        message={`Hapus rekening "${deleteTarget?.n ?? ''}"?`}
        confirmLabel="Hapus Rekening"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export function SetoranView({
  state,
  user,
  onStateChange,
}: {
  state: AppDataState;
  user: AuthUser;
  onStateChange: (next: AppDataState) => void;
}) {
  const isAdmin = user.role === 'admin';
  const activeMembers = state.mb.filter(
    (m) => m.s === 'Aktif' && (isAdmin || m.r === user.id)
  );
  const accounts = getAccounts(state);

  const [mId, setMId] = useState(activeMembers[0]?.id ?? '');
  const [t, setT] = useState(today());
  const [a, setA] = useState(() => {
    const first = activeMembers[0];
    const p = first ? byId(state.pk, first.pk) : undefined;
    return p ? String(p.iuran) : '';
  });
  const [d, setD] = useState('cash');
  const [st, setSt] = useState<PaymentStatus>('Diterima');
  const [cat, setCat] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  useEffect(() => {
    if ((!mId || !activeMembers.some((m) => m.id === mId)) && activeMembers.length > 0) {
      const first = activeMembers[0];
      setMId(first.id);
      const p = byId(state.pk, first.pk);
      if (p) setA(String(p.iuran));
    }
  }, [activeMembers.length, mId]);

  const handleMemberChange = (nextMemberId: string) => {
    setMId(nextMemberId);
    const m = byId(activeMembers, nextMemberId);
    const p = m ? byId(state.pk, m.pk) : undefined;
    if (p) setA(String(p.iuran));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const nominal = Number(a);
    if (!mId) {
      setErr('Pilih anggota aktif.');
      return;
    }
    if (!(nominal > 0)) {
      setErr('Nominal harus lebih dari 0.');
      return;
    }
    if (!t) {
      setErr('Tanggal wajib diisi.');
      return;
    }
    try {
      const next = await api.createPayment({
        m: mId,
        t,
        a: nominal,
        d,
        st: d !== 'cash' ? 'Diterima' : st,
        cat: cat.trim(),
      });
      onStateChange(next);
      setCat('');
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : 'Gagal mencatat setoran.');
    }
  };

  const handleReceive = async (id: string) => {
    const next = await api.receivePayment(id);
    onStateChange(next);
  };

  const confirmDelete = async () => {
    if (!deleteTargetId) return;
    const next = await api.deletePayment(deleteTargetId);
    onStateChange(next);
    setDeleteTargetId(null);
  };

  const visiblePayments = state.py
    .filter((y) => isAdmin || byId(state.mb, y.m)?.r === user.id)
    .slice()
    .reverse()
    .filter((y) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      const memberName = byId(state.mb, y.m)?.n.toLowerCase() ?? '';
      return memberName.includes(q) || y.t.includes(q) || (y.cat || '').toLowerCase().includes(q);
    })
    .slice(0, 100);

  return (
    <div className="space-y-6">
      {isAdmin && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile
            label="Setoran via Cash"
            value={rp(
              sum(
                state.py.filter((y) => y.d === 'cash'),
                (y) => y.a
              )
            )}
          />
          <StatTile
            label="Setoran via Transfer"
            value={rp(
              sum(
                state.py.filter((y) => y.d !== 'cash'),
                (y) => y.a
              )
            )}
          />
          <StatTile
            label="Cash Belum Diterima Admin"
            value={rp(
              sum(
                state.py.filter((y) => y.st === 'Belum disetor ke admin'),
                (y) => y.a
              )
            )}
            tone="warning"
          />
        </div>
      )}

      <Card title="Catat Setoran Iuran Harian">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Anggota (Aktif)
              <select
                value={mId}
                onChange={(e) => handleMemberChange(e.target.value)}
                className={selectCls}
              >
                {activeMembers.length === 0 && <option value="">Belum ada anggota aktif</option>}
                {activeMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.n} – {getPaketName(state, m.pk)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Tanggal Bayar
              <input type="date" value={t} onChange={(e) => setT(e.target.value)} className={inputCls} />
            </label>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Nominal (Rp)
              <input
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                value={a}
                onChange={(e) => setA(e.target.value)}
                className={inputCls}
              />
            </label>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Metode Setoran
              <select value={d} onChange={(e) => setD(e.target.value)} className={selectCls}>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.id === 'cash' ? 'Cash' : `Transfer ke ${acc.n}`}
                  </option>
                ))}
              </select>
            </label>
            {d === 'cash' && (
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Status (khusus Cash)
                <select
                  value={st}
                  onChange={(e) => setSt(e.target.value as PaymentStatus)}
                  className={selectCls}
                >
                  <option value="Diterima">Diterima</option>
                  <option value="Belum disetor ke admin">Belum disetor ke admin</option>
                </select>
              </label>
            )}
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Catatan
              <input
                type="text"
                value={cat}
                onChange={(e) => setCat(e.target.value)}
                placeholder="Opsional"
                className={inputCls}
              />
            </label>
          </div>
          <FormError message={err} />
          <button type="submit" disabled={activeMembers.length === 0} className={btnPrimaryCls}>
            Simpan Setoran
          </button>
        </form>
      </Card>

      <Card title="Riwayat Setoran Terbaru">
        <div className="mb-4 max-w-sm">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama anggota atau tanggal..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Tanggal</th>
                <th className="py-2.5 pr-4">Anggota</th>
                <th className="py-2.5 pr-4 text-right">Nominal</th>
                <th className="py-2.5 pr-4">Metode</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 pr-4">Catatan</th>
                {isAdmin && <th className="py-2.5 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {visiblePayments.length === 0 ? (
                <tr>
                  <td
                    colSpan={isAdmin ? 7 : 6}
                    className="py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    Belum ada setoran tercatat.
                  </td>
                </tr>
              ) : (
                visiblePayments.map((y) => (
                  <tr key={y.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="font-mono-num py-2.5 pr-4 whitespace-nowrap text-slate-700 dark:text-slate-300">
                      {y.t}
                    </td>
                    <td className="py-2.5 pr-4 font-medium whitespace-nowrap text-slate-900 dark:text-slate-100">
                      {byId(state.mb, y.m)?.n ?? '-'}
                    </td>
                    <td className="font-mono-num py-2.5 pr-4 text-right font-medium whitespace-nowrap text-slate-900 dark:text-slate-100">
                      {rp(y.a)}
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-slate-700 dark:text-slate-300">
                      {y.d === 'cash' ? 'Cash' : `Transfer – ${getAccountName(state, y.d)}`}
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap">
                      <StatusText status={y.st} />
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-400 max-w-[180px] truncate">
                      {y.cat || '-'}
                    </td>
                    {isAdmin && (
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {y.st !== 'Diterima' && (
                            <button
                              type="button"
                              onClick={() => handleReceive(y.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
                            >
                              <Check className="h-3 w-3" aria-hidden="true" />
                              <span>Terima</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleteTargetId(y.id)}
                            className={btnDangerCls}
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Hapus Setoran"
        message="Hapus catatan setoran ini? Saldo akun akan otomatis disesuaikan."
        confirmLabel="Hapus Setoran"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
}

export function MutasiView({
  state,
  onStateChange,
}: {
  state: AppDataState;
  onStateChange: (next: AppDataState) => void;
}) {
  const cashBal = getBalance(state, 'cash');
  const [t, setT] = useState(today());
  const [to, setTo] = useState(state.bk[0]?.id ?? '');
  const [a, setA] = useState('');
  const [cat, setCat] = useState('');
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if ((!to || !state.bk.some((b) => b.id === to)) && state.bk.length > 0) {
      setTo(state.bk[0].id);
    }
  }, [state.bk, to]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const nominal = Number(a);
    if (!t) {
      setErr('Tanggal wajib diisi.');
      return;
    }
    if (!to) {
      setErr('Pilih bank tujuan. Tambahkan bank dulu di Saldo Kas Keseluruhan.');
      return;
    }
    if (!(nominal > 0)) {
      setErr('Nominal harus lebih dari 0.');
      return;
    }
    if (nominal > cashBal) {
      setErr(`Saldo Cash tidak cukup (${rp(cashBal)}).`);
      return;
    }
    try {
      const next = await api.createMutasi({ t, to, a: nominal, cat: cat.trim() });
      onStateChange(next);
      setA('');
      setCat('');
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : 'Gagal menyimpan mutasi.');
    }
  };

  return (
    <div className="space-y-6">
      <Card
        title="Mutasi dari Cash ke Bank"
        subtitle={
          state.bk.length === 0
            ? 'Belum ada rekening bank. Tambahkan terlebih dahulu di Data Keuangan › Saldo Kas Keseluruhan.'
            : `Saldo Cash tersedia saat ini: ${rp(cashBal)}`
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Tanggal
              <input type="date" value={t} onChange={(e) => setT(e.target.value)} className={inputCls} />
            </label>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Dari
              <select disabled value="cash" className={selectCls}>
                <option value="cash">Cash (saldo {rp(cashBal)})</option>
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Ke Bank
              <select value={to} onChange={(e) => setTo(e.target.value)} className={selectCls}>
                {state.bk.length === 0 && <option value="">Belum ada bank</option>}
                {state.bk.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.n} (saldo {rp(getBalance(state, b.id))})
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Nominal (Rp)
              <input
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                value={a}
                onChange={(e) => setA(e.target.value)}
                className={inputCls}
              />
            </label>
          </div>
          <label className="block max-w-lg text-xs font-medium text-slate-600 dark:text-slate-300">
            Catatan
            <input
              type="text"
              value={cat}
              onChange={(e) => setCat(e.target.value)}
              placeholder="Opsional"
              className={inputCls}
            />
          </label>
          <FormError message={err} />
          <button type="submit" disabled={state.bk.length === 0} className={btnPrimaryCls}>
            Simpan Mutasi
          </button>
        </form>
      </Card>

      <Card title="Riwayat Mutasi Kas">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Tanggal</th>
                <th className="py-2.5 pr-4">Dari</th>
                <th className="py-2.5 pr-4">Ke</th>
                <th className="py-2.5 pr-4 text-right">Nominal</th>
                <th className="py-2.5">Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {state.mt.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    Belum ada mutasi tercatat.
                  </td>
                </tr>
              ) : (
                state.mt
                  .slice()
                  .reverse()
                  .map((mt) => (
                    <tr key={mt.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="font-mono-num py-2.5 pr-4 text-slate-700 dark:text-slate-300">{mt.t}</td>
                      <td className="py-2.5 pr-4 text-slate-700 dark:text-slate-300">
                        {getAccountName(state, mt.from)}
                      </td>
                      <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">
                        {getAccountName(state, mt.to)}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right font-semibold text-slate-900 dark:text-slate-100">
                        {rp(mt.a)}
                      </td>
                      <td className="py-2.5 text-slate-600 dark:text-slate-400">{mt.cat || '-'}</td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
