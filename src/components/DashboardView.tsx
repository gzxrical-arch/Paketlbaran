import React, { useState } from 'react';
import {
  calculateDashboard,
  getAccounts,
  getBalance,
  PAKET_JENIS,
  rp,
  sum,
} from '../lib/finance';
import type { AppDataState, DashboardFilter } from '../types';
import { btnPrimaryCls, btnSecondaryCls, Card, inputCls, selectCls, StatTile } from './ui';

export function DashboardView({ state }: { state: AppDataState }) {
  const [draft, setDraft] = useState<DashboardFilter>({ f: '', e: '', j: '', r: '', a: '' });
  const [applied, setApplied] = useState<DashboardFilter>({ f: '', e: '', j: '', r: '', a: '' });

  const c = calculateDashboard(state, applied);
  const out = c.br + c.ur + c.be + c.ue;
  const sisa = c.col - out - c.km;
  const accounts = getAccounts(state);
  const kasAktual = sum(accounts, (a) => getBalance(state, a.id));
  const pendingMembers = state.mb.filter((m) => m.s === 'Menunggu Verifikasi').length;
  const uncollectedCash = sum(
    state.py.filter((y) => y.st === 'Belum disetor ke admin'),
    (y) => y.a
  );

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    setApplied(draft);
  };

  const handleReset = () => {
    const empty: DashboardFilter = { f: '', e: '', j: '', r: '', a: '' };
    setDraft(empty);
    setApplied(empty);
  };

  return (
    <div className="space-y-6">
      <Card title="Filter Ringkasan Keuangan">
        <form onSubmit={handleApply} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Dari Tanggal
              <input
                type="date"
                value={draft.f}
                onChange={(e) => setDraft((prev) => ({ ...prev, f: e.target.value }))}
                className={inputCls}
              />
            </label>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Sampai Tanggal
              <input
                type="date"
                value={draft.e}
                onChange={(e) => setDraft((prev) => ({ ...prev, e: e.target.value }))}
                className={inputCls}
              />
            </label>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Jenis Paket
              <select
                value={draft.j}
                onChange={(e) => setDraft((prev) => ({ ...prev, j: e.target.value }))}
                className={selectCls}
              >
                <option value="">Semua</option>
                {PAKET_JENIS.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Reseller
              <select
                value={draft.r}
                onChange={(e) => setDraft((prev) => ({ ...prev, r: e.target.value }))}
                className={selectCls}
              >
                <option value="">Semua</option>
                {state.rs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.n}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Rekening / Kas
              <select
                value={draft.a}
                onChange={(e) => setDraft((prev) => ({ ...prev, a: e.target.value }))}
                className={selectCls}
              >
                <option value="">Semua</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.n}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" className={btnPrimaryCls}>
              Terapkan Filter
            </button>
            <button type="button" onClick={handleReset} className={btnSecondaryCls}>
              Reset
            </button>
          </div>
        </form>
      </Card>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Uang Terkumpul (sesuai filter)" value={rp(c.col)} />
        <StatTile
          label="Belanja Barang (realisasi / estimasi)"
          value={rp(c.br)}
          subValue={`Estimasi: ${rp(c.be)}`}
        />
        <StatTile
          label="Uang Dibagikan (realisasi / estimasi)"
          value={rp(c.ur)}
          subValue={`Estimasi: ${rp(c.ue)}`}
        />
        <StatTile label="Potongan Bagian Reseller" value={rp(c.km)} />
        <StatTile
          label="Sisa Bersih Setelah Dikurangi Semuanya"
          value={rp(sisa)}
          highlight
          tone={sisa < 0 ? 'negative' : 'positive'}
        />
        <StatTile
          label="Anggota Menunggu Verifikasi"
          value={`${pendingMembers}`}
          tone={pendingMembers > 0 ? 'warning' : 'neutral'}
        />
        <StatTile
          label="Setoran Belum Diterima Admin"
          value={rp(uncollectedCash)}
          tone={uncollectedCash > 0 ? 'warning' : 'neutral'}
        />
        <StatTile label="Posisi Kas Aktual (semua rekening)" value={rp(kasAktual)} />
      </div>

      <Card
        title="Uang Terkumpul per Cash & Rekening"
        subtitle="Perbandingan iuran masuk sesuai filter dengan saldo aktual masing-masing akun."
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Akun</th>
                <th className="py-2.5 pr-4 text-right">Iuran Masuk (Filter)</th>
                <th className="py-2.5 text-right">Saldo Aktual</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {accounts.map((a) => {
                const masuk = sum(
                  c.py.filter((y) => y.d === a.id),
                  (y) => y.a
                );
                const saldo = getBalance(state, a.id);
                return (
                  <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">{a.n}</td>
                    <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300">
                      {rp(masuk)}
                    </td>
                    <td className="font-mono-num py-2.5 text-right font-semibold text-slate-900 dark:text-slate-100">
                      {rp(saldo)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
          Estimasi = anggota Aktif yang belum dibagikan, memakai Harga Saat Pembagian bila sudah diisi (jika
          belum, Harga Jual). Realisasi = paket berstatus Dibagikan.
        </p>
      </Card>
    </div>
  );
}
