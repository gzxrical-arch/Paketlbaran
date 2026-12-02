import React, { useEffect, useState } from 'react';
import { Check, History, Pencil, Search, Trash2 } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import {
  byId,
  getPaketName,
  getResellerName,
  memberPaid,
  memberTarget,
  rp,
  sum,
  today,
} from '../lib/finance';
import type { Anggota, AppDataState, AuthUser, Reseller } from '../types';
import { MemberHistoryPanel } from './MemberHistoryPanel';
import {
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  Card,
  ConfirmDialog,
  FormError,
  inputCls,
  selectCls,
  StatusText,
} from './ui';

export function DaftarAnggotaView({
  state,
  user,
  onStateChange,
}: {
  state: AppDataState;
  user: AuthUser;
  onStateChange: (next: AppDataState) => void;
}) {
  const [n, setN] = useState('');
  const [hp, setHp] = useState('');
  const [al, setAl] = useState('');
  const [pk, setPk] = useState(state.pk[0]?.id ?? '');
  const [r, setR] = useState(state.rs[0]?.id ?? '');
  const [t0, setT0] = useState(today());
  const [cat, setCat] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if ((!pk || !state.pk.some((p) => p.id === pk)) && state.pk.length > 0) {
      setPk(state.pk[0].id);
    }
  }, [state.pk, pk]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setOkMsg(null);
    if (!n.trim() || !hp.trim() || !al.trim() || !pk || !t0) {
      setErr('Nama, HP, alamat, paket, dan tanggal mulai wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      const next = await api.createMember({
        n: n.trim(),
        hp: hp.trim(),
        al: al.trim(),
        pk,
        t0,
        r: user.role === 'admin' ? r : undefined,
        cat: cat.trim(),
      });
      onStateChange(next);
      setN('');
      setHp('');
      setAl('');
      setCat('');
      setOkMsg(
        user.role === 'admin'
          ? 'Anggota baru berhasil didaftarkan dengan status Aktif.'
          : 'Anggota baru berhasil didaftarkan dan menunggu verifikasi Admin.'
      );
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : 'Gagal mendaftarkan anggota.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card
      title="Pendaftaran Anggota Baru"
      subtitle={
        user.role === 'admin'
          ? 'Anggota yang didaftarkan Admin langsung berstatus Aktif.'
          : 'Anggota yang didaftarkan Reseller akan berstatus Menunggu Verifikasi hingga disetujui Admin.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
            Nama Lengkap
            <input type="text" value={n} onChange={(e) => setN(e.target.value)} className={inputCls} />
          </label>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
            No. HP / WA
            <input type="tel" value={hp} onChange={(e) => setHp(e.target.value)} className={inputCls} />
          </label>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
            Alamat / Wilayah
            <input type="text" value={al} onChange={(e) => setAl(e.target.value)} className={inputCls} />
          </label>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 sm:col-span-2">
            Paket Tahunan
            <select value={pk} onChange={(e) => setPk(e.target.value)} className={selectCls}>
              {state.pk.length === 0 && <option value="">Belum ada paket aktif</option>}
              {state.pk.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.n} · {p.jenis} · {rp(p.iuran)}/hari · Harga {rp(p.hargaJual)}
                </option>
              ))}
            </select>
          </label>
          {user.role === 'admin' && (
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Reseller
              <select value={r} onChange={(e) => setR(e.target.value)} className={selectCls}>
                <option value="">Admin (Langsung)</option>
                {state.rs.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.n}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
            Tanggal Mulai Iuran
            <input type="date" value={t0} onChange={(e) => setT0(e.target.value)} className={inputCls} />
          </label>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 sm:col-span-2">
            Catatan
            <textarea
              rows={2}
              value={cat}
              onChange={(e) => setCat(e.target.value)}
              className={inputCls}
            />
          </label>
        </div>

        <FormError message={err} />
        {okMsg && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{okMsg}</p>
        )}

        <button type="submit" disabled={busy || state.pk.length === 0} className={btnPrimaryCls}>
          {busy ? 'Menyimpan...' : 'Daftarkan Anggota'}
        </button>
      </form>
    </Card>
  );
}

export function ResellerView({
  state,
  onStateChange,
}: {
  state: AppDataState;
  onStateChange: (next: AppDataState) => void;
}) {
  const [n, setN] = useState('');
  const [hp, setHp] = useState('');
  const [un, setUn] = useState('');
  const [pin, setPin] = useState('');
  const [pct, setPct] = useState('');
  const [rsErr, setRsErr] = useState<string | null>(null);

  const [pctRsId, setPctRsId] = useState(state.rs[0]?.id ?? '');
  const [pctVal, setPctVal] = useState('');
  const [pctErr, setPctErr] = useState<string | null>(null);

  const [newAdminPin, setNewAdminPin] = useState('');
  const [pinErr, setPinErr] = useState<string | null>(null);
  const [pinOk, setPinOk] = useState<string | null>(null);

  const [editing, setEditing] = useState<Reseller | null>(null);
  const [editN, setEditN] = useState('');
  const [editHp, setEditHp] = useState('');
  const [editUn, setEditUn] = useState('');
  const [editPct, setEditPct] = useState('');
  const [editPin, setEditPin] = useState('');
  const [editErr, setEditErr] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Reseller | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);

  useEffect(() => {
    if ((!pctRsId || !state.rs.some((x) => x.id === pctRsId)) && state.rs.length > 0) {
      setPctRsId(state.rs[0].id);
    }
  }, [state.rs, pctRsId]);

  const handleAddReseller = async (e: React.FormEvent) => {
    e.preventDefault();
    setRsErr(null);
    if (!n.trim() || !un.trim() || pin.length < 4) {
      setRsErr('Nama, username, dan password (min. 4 karakter) wajib diisi.');
      return;
    }
    if (pct === '' || Number(pct) < 0 || Number(pct) > 100) {
      setRsErr('Persentase harus antara 0–100.');
      return;
    }
    try {
      const next = await api.createReseller({
        n: n.trim(),
        hp: hp.trim(),
        un: un.trim(),
        pin,
        pct: Number(pct),
      });
      onStateChange(next);
      setN('');
      setHp('');
      setUn('');
      setPin('');
      setPct('');
    } catch (err) {
      setRsErr(err instanceof ApiError ? err.message : 'Gagal menambah reseller.');
    }
  };

  const handlePctUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setPctErr(null);
    if (!pctRsId || pctVal === '' || Number(pctVal) < 0 || Number(pctVal) > 100) {
      setPctErr('Isi persentase 0–100.');
      return;
    }
    try {
      const next = await api.updateResellerPct(pctRsId, Number(pctVal));
      onStateChange(next);
      setPctVal('');
    } catch (err) {
      setPctErr(err instanceof ApiError ? err.message : 'Gagal mengubah persentase.');
    }
  };

  const handleChangeAdminPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinErr(null);
    setPinOk(null);
    if (newAdminPin.trim().length < 4) {
      setPinErr('PIN baru minimal 4 karakter.');
      return;
    }
    try {
      await api.changeAdminPin(newAdminPin.trim());
      setNewAdminPin('');
      setPinOk('PIN Admin berhasil diperbarui.');
    } catch (err) {
      setPinErr(err instanceof ApiError ? err.message : 'Gagal mengubah PIN Admin.');
    }
  };

  const openEdit = (rs: Reseller) => {
    setEditing(rs);
    setEditN(rs.n);
    setEditHp(rs.hp);
    setEditUn(rs.un);
    setEditPct(String(rs.pct));
    setEditPin('');
    setEditErr(null);
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setEditErr(null);
    if (!editN.trim() || !editUn.trim() || editPct === '' || Number(editPct) < 0 || Number(editPct) > 100) {
      setEditErr('Nama, username, dan persentase (0–100) wajib diisi dengan benar.');
      return;
    }
    if (editPin && editPin.length < 4) {
      setEditErr('Password baru minimal 4 karakter.');
      return;
    }
    try {
      const next = await api.updateReseller(editing.id, {
        n: editN.trim(),
        hp: editHp.trim(),
        un: editUn.trim(),
        pct: Number(editPct),
        pin: editPin || undefined,
      });
      onStateChange(next);
      setEditing(null);
    } catch (err) {
      setEditErr(err instanceof ApiError ? err.message : 'Gagal memperbarui reseller.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setActionErr(null);
    try {
      const next = await api.deleteReseller(deleteTarget.id);
      onStateChange(next);
    } catch (err) {
      setActionErr(err instanceof ApiError ? err.message : 'Gagal menghapus reseller.');
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      {editing && (
        <Card
          title={`Edit Reseller: ${editing.n}`}
          action={
            <button type="button" onClick={() => setEditing(null)} className={btnSecondaryCls}>
              Batal
            </button>
          }
        >
          <form onSubmit={handleEditSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Nama
                <input type="text" value={editN} onChange={(e) => setEditN(e.target.value)} className={inputCls} />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                No. HP
                <input type="tel" value={editHp} onChange={(e) => setEditHp(e.target.value)} className={inputCls} />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Username
                <input type="text" value={editUn} onChange={(e) => setEditUn(e.target.value)} className={inputCls} />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Persentase (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  inputMode="decimal"
                  value={editPct}
                  onChange={(e) => setEditPct(e.target.value)}
                  className={inputCls}
                />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Password Baru (opsional)
                <input
                  type="password"
                  value={editPin}
                  onChange={(e) => setEditPin(e.target.value)}
                  placeholder="Kosongkan jika tetap"
                  className={inputCls}
                />
              </label>
            </div>
            <FormError message={editErr} />
            <button type="submit" className={btnPrimaryCls}>
              Simpan Perubahan
            </button>
          </form>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Tambah Reseller">
          <form onSubmit={handleAddReseller} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Nama
                <input type="text" value={n} onChange={(e) => setN(e.target.value)} className={inputCls} />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                No. HP
                <input type="tel" value={hp} onChange={(e) => setHp(e.target.value)} className={inputCls} />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Username Login
                <input type="text" value={un} onChange={(e) => setUn(e.target.value)} className={inputCls} />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Password
                <input
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Min. 4 karakter"
                  className={inputCls}
                />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 sm:col-span-2">
                Persentase Gaji Reseller (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  inputMode="decimal"
                  value={pct}
                  onChange={(e) => setPct(e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>
            <FormError message={rsErr} />
            <button type="submit" className={btnPrimaryCls}>
              Simpan Reseller
            </button>
          </form>
        </Card>

        <div className="space-y-6">
          <Card title="Ubah Persentase Reseller">
            <form onSubmit={handlePctUpdate} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Reseller
                  <select value={pctRsId} onChange={(e) => setPctRsId(e.target.value)} className={selectCls}>
                    {state.rs.length === 0 && <option value="">Belum ada reseller</option>}
                    {state.rs.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.n}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Persentase (%)
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    inputMode="decimal"
                    value={pctVal}
                    onChange={(e) => setPctVal(e.target.value)}
                    className={inputCls}
                  />
                </label>
              </div>
              <FormError message={pctErr} />
              <button type="submit" disabled={state.rs.length === 0} className={btnPrimaryCls}>
                Simpan Persentase
              </button>
            </form>
          </Card>

          <Card title="PIN Admin Utama">
            {state.adminPasscodeManagedByEnv ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Password Admin saat ini dikelola melalui variabel lingkungan server (`ADMIN_PASSCODE`).
              </p>
            ) : (
              <form onSubmit={handleChangeAdminPin} className="space-y-4">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  PIN / Password Admin Baru
                  <input
                    type="password"
                    value={newAdminPin}
                    onChange={(e) => setNewAdminPin(e.target.value)}
                    placeholder="Minimal 4 karakter"
                    className={inputCls}
                  />
                </label>
                <FormError message={pinErr} />
                {pinOk && (
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{pinOk}</p>
                )}
                <button type="submit" className={btnPrimaryCls}>
                  Ubah PIN
                </button>
              </form>
            )}
          </Card>
        </div>
      </div>

      <Card title="Daftar Reseller">
        <FormError message={actionErr} />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Reseller</th>
                <th className="py-2.5 pr-4">Username</th>
                <th className="py-2.5 pr-4">No. HP</th>
                <th className="py-2.5 pr-4 text-right">Persentase</th>
                <th className="py-2.5 pr-4 text-right">Anggota</th>
                <th className="py-2.5 pr-4 text-right">Iuran Masuk</th>
                <th className="py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {state.rs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    Belum ada reseller terdaftar.
                  </td>
                </tr>
              ) : (
                state.rs.map((x) => {
                  const memberCount = state.mb.filter((m) => m.r === x.id).length;
                  const iuranMasuk = sum(
                    state.py.filter((y) => byId(state.mb, y.m)?.r === x.id),
                    (y) => y.a
                  );
                  return (
                    <tr key={x.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">{x.n}</td>
                      <td className="font-mono-num py-2.5 pr-4 text-slate-700 dark:text-slate-300">
                        {x.un || x.n}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-slate-600 dark:text-slate-400">
                        {x.hp || '-'}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300">
                        {x.pct || 0}%
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300">
                        {memberCount}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right font-medium text-slate-900 dark:text-slate-100">
                        {rp(iuranMasuk)}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button type="button" onClick={() => openEdit(x)} className={btnSecondaryCls}>
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(x)}
                            className={btnDangerCls}
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        </div>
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
        open={Boolean(deleteTarget)}
        title="Hapus Reseller"
        message={`Hapus reseller "${deleteTarget?.n ?? ''}"?`}
        confirmLabel="Hapus Reseller"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export function DataAnggotaView({
  state,
  onStateChange,
}: {
  state: AppDataState;
  onStateChange: (next: AppDataState) => void;
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('Semua');
  const [historyMemberId, setHistoryMemberId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Anggota | null>(null);
  const [editN, setEditN] = useState('');
  const [editHp, setEditHp] = useState('');
  const [editAl, setEditAl] = useState('');
  const [editErr, setEditErr] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Anggota | null>(null);

  const historyMember = historyMemberId ? byId(state.mb, historyMemberId) : undefined;

  const filtered = state.mb.filter((m) => {
    const matchesStatus = statusFilter === 'Semua' || m.s === statusFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      m.n.toLowerCase().includes(q) ||
      m.hp.toLowerCase().includes(q) ||
      m.al.toLowerCase().includes(q) ||
      getResellerName(state, m.r).toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const handleApprove = async (id: string) => {
    const next = await api.approveMember(id);
    onStateChange(next);
  };

  const openEdit = (m: Anggota) => {
    setEditing(m);
    setEditN(m.n);
    setEditHp(m.hp);
    setEditAl(m.al);
    setEditErr(null);
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setEditErr(null);
    if (!editN.trim() || !editHp.trim() || !editAl.trim()) {
      setEditErr('Nama, No. HP, dan alamat wajib diisi.');
      return;
    }
    try {
      const next = await api.updateMember(editing.id, {
        n: editN.trim(),
        hp: editHp.trim(),
        al: editAl.trim(),
      });
      onStateChange(next);
      setEditing(null);
    } catch (err) {
      setEditErr(err instanceof ApiError ? err.message : 'Gagal memperbarui anggota.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const next = await api.deleteMember(deleteTarget.id);
    onStateChange(next);
    if (historyMemberId === deleteTarget.id) setHistoryMemberId(null);
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      {editing && (
        <Card
          title={`Edit Anggota: ${editing.n}`}
          action={
            <button type="button" onClick={() => setEditing(null)} className={btnSecondaryCls}>
              Batal
            </button>
          }
        >
          <form onSubmit={handleEditSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Nama
                <input type="text" value={editN} onChange={(e) => setEditN(e.target.value)} className={inputCls} />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                No. HP
                <input type="tel" value={editHp} onChange={(e) => setEditHp(e.target.value)} className={inputCls} />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Alamat
                <input type="text" value={editAl} onChange={(e) => setEditAl(e.target.value)} className={inputCls} />
              </label>
            </div>
            <FormError message={editErr} />
            <button type="submit" className={btnPrimaryCls}>
              Simpan Perubahan
            </button>
          </form>
        </Card>
      )}

      {historyMember && (
        <MemberHistoryPanel
          member={historyMember}
          state={state}
          onClose={() => setHistoryMemberId(null)}
        />
      )}

      <Card
        title="Data Keseluruhan Anggota"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {['Semua', 'Aktif', 'Menunggu Verifikasi', 'Dibagikan'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        }
      >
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
              placeholder="Cari nama, HP, alamat, atau reseller..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Nama</th>
                <th className="py-2.5 pr-4">HP</th>
                <th className="py-2.5 pr-4">Alamat</th>
                <th className="py-2.5 pr-4">Paket</th>
                <th className="py-2.5 pr-4">Mulai</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 pr-4">Reseller</th>
                <th className="py-2.5 pr-4 text-right">Terbayar</th>
                <th className="py-2.5 pr-4 text-right">Sisa Tagihan</th>
                <th className="py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Belum ada anggota yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filtered.map((m) => {
                  const terbayar = memberPaid(m.id, state);
                  const sisa = Math.max(0, memberTarget(m, state) - terbayar);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {m.n}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {m.hp}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300 max-w-[160px] truncate">
                        {m.al}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {getPaketName(state, m.pk)}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {m.t0}
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        <StatusText status={m.s} />
                      </td>
                      <td className="py-2.5 pr-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {getResellerName(state, m.r)}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {rp(terbayar)}
                      </td>
                      <td
                        className={`font-mono-num py-2.5 pr-4 text-right font-medium whitespace-nowrap ${
                          sisa === 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {rp(sisa)}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {m.s === 'Menunggu Verifikasi' && (
                            <button
                              type="button"
                              onClick={() => handleApprove(m.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
                            >
                              <Check className="h-3 w-3" aria-hidden="true" />
                              <span>Setujui</span>
                            </button>
                          )}
                          <button type="button" onClick={() => openEdit(m)} className={btnSecondaryCls}>
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setHistoryMemberId(m.id)}
                            className={btnSecondaryCls}
                          >
                            <History className="h-3 w-3" aria-hidden="true" />
                            <span>Riwayat</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(m)}
                            className={btnDangerCls}
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        </div>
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
        open={Boolean(deleteTarget)}
        title="Hapus Anggota"
        message={`Hapus anggota "${deleteTarget?.n ?? ''}" beserta seluruh data setorannya? Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Hapus Anggota"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
