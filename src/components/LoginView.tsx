import React, { useState } from 'react';
import { Lock, Moon, Sun, UserCheck } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type { AuthUser } from '../types';
import { btnPrimaryCls, FormError, inputCls } from './ui';

export function LoginView({
  needsAdminSetup,
  adminManagedByEnv,
  dark,
  onToggleDark,
  onSuccess,
}: {
  needsAdminSetup: boolean;
  adminManagedByEnv: boolean;
  dark: boolean;
  onToggleDark: () => void;
  onSuccess: (token: string, user: AuthUser) => void;
}) {
  const [setupPin, setSetupPin] = useState('');
  const [setupPinConfirm, setSetupPinConfirm] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (setupPin.trim().length < 4) {
      setError('PIN / Password Admin minimal 4 karakter.');
      return;
    }
    if (setupPin !== setupPinConfirm) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.setupAdmin(setupPin.trim());
      onSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menyimpan PIN Admin.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError('Username dan password wajib diisi.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.login(username.trim(), password);
      onSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal masuk ke sistem.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 px-4 py-8 dark:bg-slate-950">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <span className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Paket Tahunan
        </span>
        <button
          type="button"
          onClick={onToggleDark}
          aria-label={dark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      <main className="mx-auto my-auto w-full max-w-md py-8">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              Paket Tahunan – Iuran Harian
            </h1>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              {needsAdminSetup
                ? 'Pengaturan awal: buat kata sandi untuk akun Admin Utama sebelum mulai mengelola paket dan setoran.'
                : 'Masuk sebagai Admin Utama atau Reseller untuk mencatat iuran harian dan memantau pembagian paket.'}
            </p>
          </div>

          {needsAdminSetup ? (
            <form onSubmit={handleSetup} className="space-y-4">
              <div className="rounded-lg border border-teal-200 bg-teal-50/70 p-3.5 text-xs text-teal-900 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-200">
                <div className="flex items-center gap-2 font-semibold">
                  <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Aktivasi Admin Utama (username: admin)</span>
                </div>
                <p className="mt-1 text-teal-800/90 dark:text-teal-300/90">
                  Kata sandi ini disimpan aman di server dan dapat diubah kapan saja di menu Reseller.
                </p>
              </div>

              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Password / PIN Admin Baru (min. 4 karakter)
                <input
                  type="password"
                  autoComplete="new-password"
                  value={setupPin}
                  onChange={(e) => setSetupPin(e.target.value)}
                  placeholder="Contoh: 1234 atau sandi pilihan Anda"
                  className={inputCls}
                />
              </label>

              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Konfirmasi Password Admin
                <input
                  type="password"
                  autoComplete="new-password"
                  value={setupPinConfirm}
                  onChange={(e) => setSetupPinConfirm(e.target.value)}
                  placeholder="Ulangi password"
                  className={inputCls}
                />
              </label>

              <FormError message={error} />

              <button type="submit" disabled={loading} className={`${btnPrimaryCls} w-full`}>
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>{loading ? 'Menyimpan...' : 'Simpan & Masuk sebagai Admin'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Username
                <input
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin atau username reseller"
                  className={inputCls}
                />
              </label>

              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Password
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className={inputCls}
                />
              </label>

              <FormError message={error} />

              <button type="submit" disabled={loading} className={`${btnPrimaryCls} w-full`}>
                {loading ? 'Memeriksa...' : 'Masuk'}
              </button>

              <p className="pt-1 text-xs text-slate-500 dark:text-slate-400">
                Gunakan username <span className="font-mono-num font-semibold">admin</span> untuk Admin Utama
                {adminManagedByEnv ? ' (password dari pengaturan server)' : ''}, atau username yang dibuat oleh
                Admin untuk Reseller. Data tersimpan otomatis di server bersama.
              </p>
            </form>
          )}
        </div>
      </main>

      <footer className="mx-auto w-full max-w-md text-center text-xs text-slate-400 dark:text-slate-500">
        Sistem Pencatatan Paket Tahunan &amp; Iuran Harian
      </footer>
    </div>
  );
}
