import React, { useState } from 'react';
import { History } from 'lucide-react';
import {
  byId,
  getPaketName,
  memberPaid,
  memberTarget,
  rp,
  sum,
  today,
} from '../lib/finance';
import type { AppDataState, AuthUser } from '../types';
import { MemberHistoryPanel } from './MemberHistoryPanel';
import { btnSecondaryCls, Card, StatTile, StatusText } from './ui';

export function ResellerDashboardView({
  state,
  user,
}: {
  state: AppDataState;
  user: AuthUser;
}) {
  const [historyMemberId, setHistoryMemberId] = useState<string | null>(null);
  const members = state.mb.filter((m) => m.r === user.id);
  const td = today();
  const sisaOf = (m: (typeof members)[number]) => Math.max(0, memberTarget(m, state) - memberPaid(m.id, state));

  const totalTarget = sum(members, (m) => memberTarget(m, state));
  const totalSisa = sum(members, sisaOf);
  const hariIni = sum(
    state.py.filter((y) => y.t === td && members.some((m) => m.id === y.m)),
    (y) => y.a
  );
  const belumSetor = members.filter(
    (m) => m.s === 'Aktif' && !state.py.some((y) => y.m === m.id && y.t === td)
  );

  const historyMember = historyMemberId ? byId(members, historyMemberId) : undefined;

  return (
    <div className="space-y-6">
      {historyMember && (
        <MemberHistoryPanel
          member={historyMember}
          state={state}
          onClose={() => setHistoryMemberId(null)}
        />
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Total yang Harus Disetor" value={rp(totalTarget)} />
        <StatTile label="Total Sisa Setoran" value={rp(totalSisa)} highlight />
        <StatTile label="Setoran Masuk Hari Ini" value={rp(hariIni)} tone="positive" />
        <StatTile
          label="Aktif, Belum Setor Hari Ini"
          value={`${belumSetor.length}`}
          tone={belumSetor.length > 0 ? 'warning' : 'neutral'}
        />
      </div>

      {belumSetor.length > 0 && (
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Belum setor hari ini:{' '}
          <span className="font-medium text-slate-900 dark:text-slate-100">
            {belumSetor.map((m) => m.n).join(', ')}
          </span>
        </p>
      )}

      <Card
        title="Daftar Anggota Saya"
        subtitle="Klik Riwayat pada anggota untuk melihat setoran dan mengirim kwitansi WhatsApp."
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Nama Anggota</th>
                <th className="py-2.5 pr-4">Paket</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 pr-4 text-right">Harus Disetor</th>
                <th className="py-2.5 pr-4 text-right">Terbayar</th>
                <th className="py-2.5 pr-4 text-right">Sisa Setoran</th>
                <th className="py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {members.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Belum ada anggota terdaftar di bawah akun Anda.
                  </td>
                </tr>
              ) : (
                members.map((m) => {
                  const target = memberTarget(m, state);
                  const paid = memberPaid(m.id, state);
                  const sisa = Math.max(0, target - paid);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {m.n}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {getPaketName(state, m.pk)}
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        <StatusText status={m.s} />
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {rp(target)}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {rp(paid)}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {rp(sisa)}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setHistoryMemberId(m.id)}
                          className={btnSecondaryCls}
                        >
                          <History className="h-3 w-3" aria-hidden="true" />
                          <span>Riwayat</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export function ResellerGajiView({
  state,
  user,
}: {
  state: AppDataState;
  user: AuthUser;
}) {
  const reseller = byId(state.rs, user.id);
  const pct = reseller?.pct ?? 0;
  const members = state.mb.filter((m) => m.r === user.id);
  const totalGaji = sum(members, (m) => (memberPaid(m.id, state) * pct) / 100);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatTile label="Persentase Komisi Anda" value={`${pct}%`} />
        <StatTile label="Total Gaji yang Didapat" value={rp(totalGaji)} highlight tone="positive" />
      </div>

      <Card title="Rincian Komisi per Anggota">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Nama Anggota</th>
                <th className="py-2.5 pr-4 text-right">Setoran Masuk</th>
                <th className="py-2.5 text-right">Gaji ({pct}%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {members.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Belum ada anggota untuk dihitung komisinya.
                  </td>
                </tr>
              ) : (
                members.map((m) => {
                  const paid = memberPaid(m.id, state);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">
                        {m.n}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300">
                        {rp(paid)}
                      </td>
                      <td className="font-mono-num py-2.5 text-right font-semibold text-emerald-700 dark:text-emerald-400">
                        {rp((paid * pct) / 100)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
