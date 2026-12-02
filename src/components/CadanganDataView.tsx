import React, { useEffect, useState } from 'react';
import { Copy, Download, RotateCcw, Trash2 } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { buildPaymentsTsv } from '../lib/finance';
import type { AppDataState } from '../types';
import {
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  Card,
  ConfirmDialog,
  FormError,
  inputCls,
} from './ui';

export function CadanganDataView({
  state,
  onStateChange,
}: {
  state: AppDataState;
  onStateChange: (next: AppDataState) => void;
}) {
  const [backupJson, setBackupJson] = useState('');
  const [restoreText, setRestoreText] = useState('');
  const [restoreErr, setRestoreErr] = useState<string | null>(null);
  const [restoreOk, setRestoreOk] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'json' | 'tsv' | null>(null);

  const [pendingRestoreObj, setPendingRestoreObj] = useState<Record<string, unknown> | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const tsv = buildPaymentsTsv(state);

  useEffect(() => {
    let active = true;
    api
      .exportBackup()
      .then((data) => {
        if (active) setBackupJson(JSON.stringify(data));
      })
      .catch(() => {
        if (active) setBackupJson(JSON.stringify(state));
      });
    return () => {
      active = false;
    };
  }, [state.version]);

  const handleCopy = async (text: string, key: 'json' | 'tsv') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrepareRestore = (e: React.FormEvent) => {
    e.preventDefault();
    setRestoreErr(null);
    setRestoreOk(null);
    try {
      const parsed = JSON.parse(restoreText) as Record<string, unknown>;
      if (!parsed || !Array.isArray(parsed.pk)) {
        setRestoreErr('Format cadangan tidak valid.');
        return;
      }
      setPendingRestoreObj(parsed);
    } catch {
      setRestoreErr('Teks cadangan tidak bisa dibaca.');
    }
  };

  const confirmRestore = async () => {
    if (!pendingRestoreObj) return;
    setRestoreErr(null);
    try {
      const next = await api.restoreBackup(pendingRestoreObj);
      onStateChange(next);
      setRestoreText('');
      setRestoreOk('Data cadangan berhasil dipulihkan ke server.');
    } catch (err) {
      setRestoreErr(err instanceof ApiError ? err.message : 'Gagal memulihkan data.');
    } finally {
      setPendingRestoreObj(null);
    }
  };

  const confirmReset = async () => {
    const next = await api.resetAllData();
    onStateChange(next);
    setConfirmResetOpen(false);
  };

  return (
    <div className="space-y-6">
      <Card
        title="Cadangkan Data (JSON)"
        subtitle="Salin atau unduh file cadangan ini untuk memulihkan data atau memindahkannya ke server lain."
        action={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleCopy(backupJson, 'json')}
              className={btnSecondaryCls}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copiedKey === 'json' ? 'Tersalin' : 'Salin JSON'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownload(backupJson, 'cadangan-paketan.json', 'application/json')}
              className={btnSecondaryCls}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Unduh .json</span>
            </button>
          </div>
        }
      >
        <textarea
          readOnly
          rows={4}
          value={backupJson}
          onClick={(e) => e.currentTarget.select()}
          className={`${inputCls} font-mono-num text-xs`}
        />
      </Card>

      <Card title="Pulihkan dari Cadangan">
        <form onSubmit={handlePrepareRestore} className="space-y-4">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
            Tempel Teks Cadangan JSON
            <textarea
              rows={4}
              value={restoreText}
              onChange={(e) => setRestoreText(e.target.value)}
              placeholder='{"pk":[...], ...}'
              className={`${inputCls} font-mono-num text-xs`}
            />
          </label>
          <FormError message={restoreErr} />
          {restoreOk && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{restoreOk}</p>
          )}
          <button type="submit" className={btnPrimaryCls}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Pulihkan Data</span>
          </button>
        </form>
      </Card>

      <Card
        title="Laporan Iuran (Tempel ke Excel)"
        subtitle="Format tab-separated (TSV) siap ditempel langsung ke Microsoft Excel atau Google Sheets."
        action={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleCopy(tsv, 'tsv')}
              className={btnSecondaryCls}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copiedKey === 'tsv' ? 'Tersalin' : 'Salin ke Clipboard'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownload(tsv, 'laporan-iuran.tsv', 'text/tab-separated-values')}
              className={btnSecondaryCls}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Unduh .tsv</span>
            </button>
          </div>
        }
      >
        <textarea
          readOnly
          rows={5}
          value={tsv}
          onClick={(e) => e.currentTarget.select()}
          className={`${inputCls} font-mono-num text-xs`}
        />
      </Card>

      <Card
        title="Reset Data Operasional"
        subtitle="Menghapus seluruh data paket, barang, reseller, anggota, setoran, dan mutasi secara permanen."
      >
        <button
          type="button"
          onClick={() => setConfirmResetOpen(true)}
          className={btnDangerCls}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Hapus Semua Data</span>
        </button>
      </Card>

      <ConfirmDialog
        open={Boolean(pendingRestoreObj)}
        title="Timpa Semua Data?"
        message="Seluruh data saat ini akan digantikan oleh data dari file cadangan yang Anda tempel."
        confirmLabel="Ya, Pulihkan Data"
        danger
        onConfirm={confirmRestore}
        onCancel={() => setPendingRestoreObj(null)}
      />

      <ConfirmDialog
        open={confirmResetOpen}
        title="Hapus Semua Data?"
        message="Semua paket, barang, reseller, anggota, setoran, dan mutasi akan dihapus permanen. Tindakan ini tidak dapat dibatalkan."
        confirmLabel="Hapus Semua Data"
        danger
        onConfirm={confirmReset}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
}
