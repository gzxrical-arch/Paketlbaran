import React, { useState } from 'react';
import { PackageCheck, Search } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import {
  byId,
  getAccounts,
  getBalance,
  getResellerName,
  hargaBagiOrJual,
  itemsText,
  memberPaid,
  memberTotalHarga,
  rp,
  splitPaket,
  sum,
} from '../lib/finance';
import type { Anggota, AppDataState } from '../types';
import {
  btnPrimaryCls,
  Card,
  ConfirmDialog,
  DeltaAmount,
  FormError,
  StatTile,
  StatusText,
} from './ui';

export function BelanjaBarangView({ state }: { state: AppDataState }) {
  const activeWithPaket = state.mb.filter((m) => m.s === 'Aktif' && byId(state.pk, m.pk));

  const itemCounts: Record<string, number> = {};
  const lumpMap: Record<string, { n: string; c: number; t: number }> = {};
  let nb = 0;

  activeWithPaket.forEach((m) => {
    const p = byId(state.pk, m.pk);
    if (!p || p.jenis === 'Uang Saja') return;
    nb += 1;
    if ((p.items || []).length > 0) {
      p.items.forEach((i) => {
        itemCounts[i.b] = (itemCounts[i.b] || 0) + i.q;
      });
    } else {
      const bVal = splitPaket(p, memberTotalHarga(m, state), state.br).b;
      if (bVal > 0) {
        const entry = (lumpMap[p.id] = lumpMap[p.id] || { n: p.n, c: 0, t: 0 });
        entry.c += 1;
        entry.t += bVal;
      }
    }
  });

  const rows = Object.keys(itemCounts)
    .map((id) => {
      const b = byId(state.br, id);
      return b ? { b, q: itemCounts[id] } : null;
    })
    .filter((x): x is { b: NonNullable<typeof x>['b']; q: number } => Boolean(x));

  const lumpList = Object.values(lumpMap);
  const totalBelanja = sum(rows, (x) => x.b.hs * x.q) + sum(lumpList, (l) => l.t);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatTile label="Anggota Aktif yang Menunggu Paket Barang" value={`${nb}`} />
        <StatTile label="Total Perkiraan Dana Belanja" value={rp(totalBelanja)} highlight />
      </div>

      <Card
        title="Barang yang Harus Dibelanjakan"
        subtitle="Dihitung dari anggota berstatus Aktif yang belum ditandai Dibagikan."
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Nama Barang</th>
                <th className="py-2.5 pr-4 text-right">Jumlah</th>
                <th className="py-2.5 pr-4 text-right">Perkiraan / Unit</th>
                <th className="py-2.5 pr-4 text-right">Total Perkiraan</th>
                <th className="py-2.5 pr-4 text-right">Total Harga di Paket</th>
                <th className="py-2.5 text-right">Selisih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    Belum ada barang terinci untuk dibelanjakan.
                  </td>
                </tr>
              ) : (
                rows.map(({ b, q }) => (
                  <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">{b.n}</td>
                    <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300">
                      {q}
                    </td>
                    <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300">
                      {rp(b.hs)}
                    </td>
                    <td className="font-mono-num py-2.5 pr-4 text-right font-medium text-slate-900 dark:text-slate-100">
                      {rp(b.hs * q)}
                    </td>
                    <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300">
                      {rp(b.hp * q)}
                    </td>
                    <td className="py-2.5 text-right">
                      <DeltaAmount amount={(b.hs - b.hp) * q} formatFn={rp} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {lumpList.length > 0 && (
        <Card
          title="Barang yang Belum Dirinci"
          subtitle="Lengkapi rincian barang di menu Paket › Isi Paket."
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-4">Paket</th>
                  <th className="py-2.5 pr-4 text-right">Jumlah Anggota</th>
                  <th className="py-2.5 text-right">Nilai Barang</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {lumpList.map((l) => (
                  <tr key={l.n}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">{l.n}</td>
                    <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300">
                      {l.c}
                    </td>
                    <td className="font-mono-num py-2.5 text-right font-medium text-slate-900 dark:text-slate-100">
                      {rp(l.t)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

export function UangDiambilView({ state }: { state: AppDataState }) {
  const activeWithPaket = state.mb.filter((m) => m.s === 'Aktif' && byId(state.pk, m.pk));
  const grouped: Record<string, { n: string; c: number; u: number }> = {};

  activeWithPaket.forEach((m) => {
    const p = byId(state.pk, m.pk);
    if (!p) return;
    const u = splitPaket(p, memberTotalHarga(m, state), state.br).u;
    if (u <= 0) return;
    const g = (grouped[p.id] = grouped[p.id] || { n: p.n, c: 0, u });
    g.c += 1;
    g.u = u;
  });

  const rows = Object.values(grouped);
  const totalUang = sum(rows, (g) => g.c * g.u);
  const accounts = getAccounts(state);
  const kasAktual = sum(accounts, (a) => getBalance(state, a.id));
  const diff = kasAktual - totalUang;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile label="Total Uang yang Harus Diambil untuk Dibagikan" value={rp(totalUang)} highlight />
        <StatTile label="Saldo Kas Aktual" value={rp(kasAktual)} />
        <StatTile
          label={diff >= 0 ? 'Kelebihan Kas' : 'Kekurangan Kas'}
          value={rp(Math.abs(diff))}
          tone={diff >= 0 ? 'positive' : 'negative'}
        />
      </div>

      <Card title="Rincian Uang yang Harus Diambil">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Paket</th>
                <th className="py-2.5 pr-4 text-right">Jumlah Anggota</th>
                <th className="py-2.5 pr-4 text-right">Uang per Anggota</th>
                <th className="py-2.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    Tidak ada bagian uang untuk anggota aktif saat ini.
                  </td>
                </tr>
              ) : (
                rows.map((g) => (
                  <tr key={g.n} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">{g.n}</td>
                    <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300">
                      {g.c}
                    </td>
                    <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300">
                      {rp(g.u)}
                    </td>
                    <td className="font-mono-num py-2.5 text-right font-semibold text-slate-900 dark:text-slate-100">
                      {rp(g.c * g.u)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Sumber Dana (Saldo Aktual)">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Akun</th>
                <th className="py-2.5 text-right">Saldo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {accounts.map((a) => (
                <tr key={a.id}>
                  <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">{a.n}</td>
                  <td className="font-mono-num py-2.5 text-right font-semibold text-slate-900 dark:text-slate-100">
                    {rp(getBalance(state, a.id))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export function DetailAnggotaBarangView({ state }: { state: AppDataState }) {
  const [query, setQuery] = useState('');
  const list = state.mb.filter(
    (m) => (m.s === 'Aktif' || m.s === 'Dibagikan') && byId(state.pk, m.pk)
  );
  const filtered = list.filter((m) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      m.n.toLowerCase().includes(q) ||
      getResellerName(state, m.r).toLowerCase().includes(q) ||
      (byId(state.pk, m.pk)?.n.toLowerCase() ?? '').includes(q)
    );
  });

  return (
    <Card title="Detail Barang & Uang per Anggota">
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
            placeholder="Cari anggota, paket, atau reseller..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <th className="py-2.5 pr-4">Anggota</th>
              <th className="py-2.5 pr-4">Paket</th>
              <th className="py-2.5 pr-4">Reseller</th>
              <th className="py-2.5 pr-4">Barang yang Diberikan</th>
              <th className="py-2.5 pr-4 text-right">Nilai Barang</th>
              <th className="py-2.5 pr-4 text-right">Uang</th>
              <th className="py-2.5 pr-4 text-right">Total</th>
              <th className="py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Belum ada anggota aktif atau dibagikan.
                </td>
              </tr>
            ) : (
              filtered.map((m) => {
                const p = byId(state.pk, m.pk)!;
                const s = splitPaket(p, memberTotalHarga(m, state), state.br);
                const barangLabel = itemsText(p, state.br) || (s.b > 0 ? 'Barang (belum dirinci)' : '-');
                return (
                  <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {m.n}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {p.n}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {getResellerName(state, m.r)}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300 max-w-[240px] truncate">
                      {barangLabel}
                    </td>
                    <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {rp(s.b)}
                    </td>
                    <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {rp(s.u)}
                    </td>
                    <td className="font-mono-num py-2.5 pr-4 text-right font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {rp(s.b + s.u)}
                    </td>
                    <td className="py-2.5 whitespace-nowrap">
                      <StatusText status={m.s} />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export function PenyerahanPaketView({
  state,
  onStateChange,
}: {
  state: AppDataState;
  onStateChange: (next: AppDataState) => void;
}) {
  const [targetMember, setTargetMember] = useState<Anggota | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const list = state.mb.filter((m) => m.s === 'Aktif' || m.s === 'Dibagikan');

  const confirmDistribute = async () => {
    if (!targetMember) return;
    setErr(null);
    try {
      const next = await api.distributeMember(targetMember.id);
      onStateChange(next);
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : 'Gagal menandai paket dibagikan.');
    } finally {
      setTargetMember(null);
    }
  };

  const targetPaket = targetMember ? byId(state.pk, targetMember.pk) : undefined;
  const lockedHarga = targetPaket ? hargaBagiOrJual(targetPaket) : 0;

  return (
    <div className="space-y-4">
      <Card
        title="Penyerahan Paket"
        subtitle="Saat ditandai Dibagikan, harga pembagian saat itu dikunci sebagai realisasi."
      >
        <FormError message={err} />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Anggota</th>
                <th className="py-2.5 pr-4">Paket</th>
                <th className="py-2.5 pr-4 text-right">Harga Jual</th>
                <th className="py-2.5 pr-4 text-right">Harga Pembagian</th>
                <th className="py-2.5 pr-4 text-right">Selisih</th>
                <th className="py-2.5 pr-4 text-right">Terbayar</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 text-right">Aksi / Tanggal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {list.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Belum ada anggota berstatus Aktif atau Dibagikan.
                  </td>
                </tr>
              ) : (
                list.map((m) => {
                  const p = byId(state.pk, m.pk);
                  const hargaJual = p?.hargaJual ?? 0;
                  const v = memberTotalHarga(m, state);
                  const diff = v - hargaJual;
                  const notFilled = m.hb == null && !(p && p.hargaBagi);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {m.n}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {p?.n ?? '-'}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {rp(hargaJual)}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {rp(v)}
                        {notFilled && (
                          <span className="ml-1 text-xs font-normal text-slate-400">(belum diisi)</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-4 text-right whitespace-nowrap">
                        <DeltaAmount amount={diff} formatFn={rp} />
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {rp(memberPaid(m.id, state))}
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        <StatusText status={m.s} />
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        {m.s === 'Aktif' ? (
                          <button
                            type="button"
                            onClick={() => setTargetMember(m)}
                            className={btnPrimaryCls}
                          >
                            <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Tandai Dibagikan</span>
                          </button>
                        ) : (
                          <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                            {m.tb || '-'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(targetMember)}
        title="Konfirmasi Penyerahan Paket"
        message={`Tandai paket untuk "${targetMember?.n ?? ''}" sudah dibagikan? Harga realisasi akan dikunci sebesar ${rp(lockedHarga)}.`}
        confirmLabel="Tandai Dibagikan"
        onConfirm={confirmDistribute}
        onCancel={() => setTargetMember(null)}
      />
    </div>
  );
}
