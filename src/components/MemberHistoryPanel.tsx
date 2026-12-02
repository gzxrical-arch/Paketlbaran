import React from 'react';
import { ExternalLink, X } from 'lucide-react';
import {
  buildWaReceiptUrl,
  getAccountName,
  getPaketName,
  memberPaid,
  memberTarget,
  rp,
} from '../lib/finance';
import type { Anggota, AppDataState } from '../types';
import { btnSecondaryCls, Card, StatusText } from './ui';

export function MemberHistoryPanel({
  member,
  state,
  onClose,
}: {
  member: Anggota;
  state: AppDataState;
  onClose: () => void;
}) {
  const payments = state.py.filter((y) => y.m === member.id).slice().reverse();
  const targetAmount = memberTarget(member, state);
  const paidAmount = memberPaid(member.id, state);
  const remaining = Math.max(0, targetAmount - paidAmount);

  return (
    <Card
      title={`Riwayat Setoran: ${member.n}`}
      subtitle={`${getPaketName(state, member.pk)} · ${member.hp} · ${member.al}`}
      action={
        <button type="button" onClick={onClose} className={btnSecondaryCls}>
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Tutup</span>
        </button>
      }
      className="mb-4"
    >
      <div className="mb-4 flex flex-wrap gap-6 border-b border-slate-100 pb-3 text-sm dark:border-slate-800">
        <div>
          <span className="text-xs text-slate-500 dark:text-slate-400">Harus disetor: </span>
          <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
            {rp(targetAmount)}
          </span>
        </div>
        <div>
          <span className="text-xs text-slate-500 dark:text-slate-400">Terbayar: </span>
          <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
            {rp(paidAmount)}
          </span>
        </div>
        <div>
          <span className="text-xs text-slate-500 dark:text-slate-400">Sisa tagihan: </span>
          <span
            className={`font-mono-num font-semibold ${
              remaining === 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {rp(remaining)}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <th className="py-2.5 pr-4">Tanggal</th>
              <th className="py-2.5 pr-4 text-right">Nominal</th>
              <th className="py-2.5 pr-4">Tujuan</th>
              <th className="py-2.5 pr-4">Status</th>
              <th className="py-2.5 text-right">Kwitansi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {payments.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  Belum ada setoran tercatat untuk anggota ini.
                </td>
              </tr>
            ) : (
              payments.map((y) => (
                <tr key={y.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="font-mono-num py-2.5 pr-4 whitespace-nowrap text-slate-700 dark:text-slate-300">
                    {y.t}
                  </td>
                  <td className="font-mono-num py-2.5 pr-4 text-right font-medium whitespace-nowrap text-slate-900 dark:text-slate-100">
                    {rp(y.a)}
                  </td>
                  <td className="py-2.5 pr-4 whitespace-nowrap text-slate-700 dark:text-slate-300">
                    {getAccountName(state, y.d)}
                  </td>
                  <td className="py-2.5 pr-4 whitespace-nowrap">
                    <StatusText status={y.st} />
                  </td>
                  <td className="py-2.5 text-right whitespace-nowrap">
                    <a
                      href={buildWaReceiptUrl(member, y.a, y.t, paidAmount, remaining)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
                    >
                      <span>Kirim WA</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
