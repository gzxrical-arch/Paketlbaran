import React, { useEffect, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import {
  byId,
  itemsHargaBelanja,
  itemsHargaPaket,
  itemsText,
  PAKET_JENIS,
  rp,
  splitPaket,
  sum,
} from '../lib/finance';
import type { AppDataState, Paket, PaketJenis } from '../types';
import {
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  Card,
  ConfirmDialog,
  DeltaAmount,
  FormError,
  inputCls,
  selectCls,
} from './ui';

export function InputPaketView({
  state,
  onStateChange,
}: {
  state: AppDataState;
  onStateChange: (next: AppDataState) => void;
}) {
  const [n, setN] = useState('');
  const [jenis, setJenis] = useState<PaketJenis>('Uang + Barang');
  const [iuran, setIuran] = useState('');
  const [tenor, setTenor] = useState('365');
  const [pkErr, setPkErr] = useState<string | null>(null);
  const [pkBusy, setPkBusy] = useState(false);

  const [hbPaketId, setHbPaketId] = useState(state.pk[0]?.id ?? '');
  const [hbVal, setHbVal] = useState('');
  const [hbErr, setHbErr] = useState<string | null>(null);
  const [hbBusy, setHbBusy] = useState(false);

  const [editing, setEditing] = useState<Paket | null>(null);
  const [editN, setEditN] = useState('');
  const [editIuran, setEditIuran] = useState('');
  const [editTenor, setEditTenor] = useState('');
  const [editErr, setEditErr] = useState<string | null>(null);
  const [editBusy, setEditBusy] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Paket | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);

  useEffect(() => {
    if (!hbPaketId && state.pk.length > 0) {
      setHbPaketId(state.pk[0].id);
    } else if (hbPaketId && !state.pk.some((p) => p.id === hbPaketId)) {
      setHbPaketId(state.pk[0]?.id ?? '');
    }
  }, [state.pk, hbPaketId]);

  const handleAddPaket = async (e: React.FormEvent) => {
    e.preventDefault();
    setPkErr(null);
    const iu = Number(iuran);
    const tn = Number(tenor);
    if (!n.trim() || !(iu > 0) || !(tn > 0)) {
      setPkErr('Nama paket, iuran harian, dan tenor (>0) wajib diisi.');
      return;
    }
    setPkBusy(true);
    try {
      const next = await api.createPaket({ n: n.trim(), jenis, iuran: iu, tenor: tn });
      onStateChange(next);
      setN('');
      setIuran('');
      setTenor('365');
    } catch (err) {
      setPkErr(err instanceof ApiError ? err.message : 'Gagal menyimpan paket.');
    } finally {
      setPkBusy(false);
    }
  };

  const handleSetHargaBagi = async (e: React.FormEvent) => {
    e.preventDefault();
    setHbErr(null);
    const v = Number(hbVal);
    if (!hbPaketId || !(v > 0)) {
      setHbErr('Pilih paket dan isi harga > 0.');
      return;
    }
    setHbBusy(true);
    try {
      const next = await api.setHargaBagi(hbPaketId, v);
      onStateChange(next);
      setHbVal('');
    } catch (err) {
      setHbErr(err instanceof ApiError ? err.message : 'Gagal menyimpan harga pembagian.');
    } finally {
      setHbBusy(false);
    }
  };

  const openEdit = (p: Paket) => {
    setEditing(p);
    setEditN(p.n);
    setEditIuran(String(p.iuran));
    setEditTenor(String(p.tenor));
    setEditErr(null);
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setEditErr(null);
    const iu = Number(editIuran);
    const tn = Number(editTenor);
    if (!editN.trim() || !(iu > 0) || !(tn > 0)) {
      setEditErr('Nama paket, iuran, dan tenor harus lebih dari 0.');
      return;
    }
    setEditBusy(true);
    try {
      const next = await api.updatePaket(editing.id, { n: editN.trim(), iuran: iu, tenor: tn });
      onStateChange(next);
      setEditing(null);
    } catch (err) {
      setEditErr(err instanceof ApiError ? err.message : 'Gagal memperbarui paket.');
    } finally {
      setEditBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setActionErr(null);
    try {
      const next = await api.deletePaket(deleteTarget.id);
      onStateChange(next);
      setDeleteTarget(null);
    } catch (err) {
      setActionErr(err instanceof ApiError ? err.message : 'Gagal menghapus paket.');
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      {editing && (
        <Card
          title={`Edit Paket: ${editing.n}`}
          action={
            <button type="button" onClick={() => setEditing(null)} className={btnSecondaryCls}>
              Batal
            </button>
          }
        >
          <form onSubmit={handleEditSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Nama Paket
                <input type="text" value={editN} onChange={(e) => setEditN(e.target.value)} className={inputCls} />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Iuran Harian (Rp)
                <input
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={editIuran}
                  onChange={(e) => setEditIuran(e.target.value)}
                  className={inputCls}
                />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Tenor (hari)
                <input
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  value={editTenor}
                  onChange={(e) => setEditTenor(e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>
            <FormError message={editErr} />
            <button type="submit" disabled={editBusy} className={btnPrimaryCls}>
              {editBusy ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </form>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Tambah Paket">
          <form onSubmit={handleAddPaket} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Nama Paket
                <input
                  type="text"
                  value={n}
                  onChange={(e) => setN(e.target.value)}
                  placeholder="Contoh: Paket Lebaran A"
                  className={inputCls}
                />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Jenis
                <select
                  value={jenis}
                  onChange={(e) => setJenis(e.target.value as PaketJenis)}
                  className={selectCls}
                >
                  {PAKET_JENIS.map((j) => (
                    <option key={j} value={j}>
                      {j}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Iuran Harian (Rp)
                <input
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={iuran}
                  onChange={(e) => setIuran(e.target.value)}
                  placeholder="10000"
                  className={inputCls}
                />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Tenor (hari)
                <input
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  value={tenor}
                  onChange={(e) => setTenor(e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>
            {Number(iuran) > 0 && Number(tenor) > 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Harga Jual otomatis:{' '}
                <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                  {rp(Number(iuran) * Number(tenor))}
                </span>
              </p>
            )}
            <FormError message={pkErr} />
            <button type="submit" disabled={pkBusy} className={btnPrimaryCls}>
              {pkBusy ? 'Menyimpan...' : 'Simpan Paket'}
            </button>
          </form>
        </Card>

        <Card
          title="Input Harga Saat Pembagian"
          subtitle="Tercatat terpisah; Harga Jual tidak berubah."
        >
          <form onSubmit={handleSetHargaBagi} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Paket
                <select
                  value={hbPaketId}
                  onChange={(e) => setHbPaketId(e.target.value)}
                  className={selectCls}
                >
                  {state.pk.length === 0 && <option value="">Belum ada paket</option>}
                  {state.pk.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.n}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Harga Saat Pembagian (Rp)
                <input
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={hbVal}
                  onChange={(e) => setHbVal(e.target.value)}
                  placeholder="Masukkan nominal"
                  className={inputCls}
                />
              </label>
            </div>
            <FormError message={hbErr} />
            <button type="submit" disabled={hbBusy || state.pk.length === 0} className={btnPrimaryCls}>
              {hbBusy ? 'Menyimpan...' : 'Simpan Harga'}
            </button>
          </form>
        </Card>
      </div>

      <Card title="Daftar Paket Tahunan">
        <FormError message={actionErr} />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Paket</th>
                <th className="py-2.5 pr-4">Jenis</th>
                <th className="py-2.5 pr-4 text-right">Iuran/hari</th>
                <th className="py-2.5 pr-4 text-right">Tenor</th>
                <th className="py-2.5 pr-4 text-right">Harga Jual</th>
                <th className="py-2.5 pr-4 text-right">Harga Pembagian</th>
                <th className="py-2.5 pr-4 text-right">Selisih</th>
                <th className="py-2.5 pr-4 text-right">Uang</th>
                <th className="py-2.5 pr-4">Barang</th>
                <th className="py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {state.pk.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Belum ada paket terdaftar. Tambahkan paket pertama di atas.
                  </td>
                </tr>
              ) : (
                state.pk.map((p) => {
                  const uangSplit = splitPaket(p, p.hargaJual, state.br).u;
                  const barangTxt = itemsText(p, state.br) || p.brg || '-';
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {p.n}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {p.jenis}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {rp(p.iuran)}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {p.tenor} hr
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right font-medium whitespace-nowrap text-slate-900 dark:text-slate-100">
                        {rp(p.hargaJual)}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {p.hargaBagi ? rp(p.hargaBagi) : '-'}
                      </td>
                      <td className="py-2.5 pr-4 text-right whitespace-nowrap">
                        {p.hargaBagi ? (
                          <DeltaAmount amount={p.hargaBagi - p.hargaJual} formatFn={rp} />
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {rp(uangSplit)}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300 max-w-[220px] truncate">
                        {barangTxt}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button type="button" onClick={() => openEdit(p)} className={btnSecondaryCls}>
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button type="button" onClick={() => setDeleteTarget(p)} className={btnDangerCls}>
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
        title="Hapus Paket"
        message={`Hapus paket "${deleteTarget?.n ?? ''}"? Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Hapus Paket"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export function IsiPaketView({
  state,
  onStateChange,
}: {
  state: AppDataState;
  onStateChange: (next: AppDataState) => void;
}) {
  const [brName, setBrName] = useState('');
  const [brHp, setBrHp] = useState('');
  const [brHs, setBrHs] = useState('');
  const [brErr, setBrErr] = useState<string | null>(null);

  const [updBarangId, setUpdBarangId] = useState(state.br[0]?.id ?? '');
  const [updHs, setUpdHs] = useState('');
  const [updErr, setUpdErr] = useState<string | null>(null);

  const nonUangPaket = state.pk.filter((p) => p.jenis !== 'Uang Saja');
  const [addPkId, setAddPkId] = useState(nonUangPaket[0]?.id ?? '');
  const [addBrId, setAddBrId] = useState(state.br[0]?.id ?? '');
  const [addQty, setAddQty] = useState('1');
  const [addErr, setAddErr] = useState<string | null>(null);

  const uangPaket = state.pk.filter((p) => p.jenis !== 'Barang Saja');
  const [manPkId, setManPkId] = useState(uangPaket[0]?.id ?? '');
  const [manUang, setManUang] = useState('');
  const [manErr, setManErr] = useState<string | null>(null);

  const [deleteBarangTarget, setDeleteBarangTarget] = useState<{ id: string; n: string } | null>(null);

  useEffect(() => {
    if ((!updBarangId || !state.br.some((b) => b.id === updBarangId)) && state.br.length > 0) {
      setUpdBarangId(state.br[0].id);
    }
    if ((!addBrId || !state.br.some((b) => b.id === addBrId)) && state.br.length > 0) {
      setAddBrId(state.br[0].id);
    }
  }, [state.br, updBarangId, addBrId]);

  useEffect(() => {
    if ((!addPkId || !nonUangPaket.some((p) => p.id === addPkId)) && nonUangPaket.length > 0) {
      setAddPkId(nonUangPaket[0].id);
    }
    if ((!manPkId || !uangPaket.some((p) => p.id === manPkId)) && uangPaket.length > 0) {
      setManPkId(uangPaket[0].id);
    }
  }, [state.pk]);

  const handleAddBarang = async (e: React.FormEvent) => {
    e.preventDefault();
    setBrErr(null);
    const hp = Number(brHp);
    const hs = Number(brHs);
    if (!brName.trim() || !(hp > 0) || !(hs > 0)) {
      setBrErr('Nama barang, harga di paket, dan harga perkiraan belanja (>0) wajib diisi.');
      return;
    }
    try {
      const next = await api.createBarang({ n: brName.trim(), hp, hs });
      onStateChange(next);
      setBrName('');
      setBrHp('');
      setBrHs('');
    } catch (err) {
      setBrErr(err instanceof ApiError ? err.message : 'Gagal menyimpan barang.');
    }
  };

  const handleUpdateHs = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdErr(null);
    const hs = Number(updHs);
    if (!updBarangId || !(hs > 0)) {
      setUpdErr('Pilih barang dan isi harga > 0.');
      return;
    }
    try {
      const next = await api.updateBarangHargaBelanja(updBarangId, hs);
      onStateChange(next);
      setUpdHs('');
    } catch (err) {
      setUpdErr(err instanceof ApiError ? err.message : 'Gagal memperbarui harga belanja.');
    }
  };

  const handleAddItemToPaket = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddErr(null);
    const q = Number(addQty);
    if (!addPkId || !addBrId || !(q > 0)) {
      setAddErr('Pilih paket, barang, dan jumlah > 0.');
      return;
    }
    try {
      const next = await api.addPaketItem(addPkId, addBrId, q);
      onStateChange(next);
      setAddQty('1');
    } catch (err) {
      setAddErr(err instanceof ApiError ? err.message : 'Gagal memasukkan barang ke paket.');
    }
  };

  const handleSetUangManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setManErr(null);
    if (!manPkId || manUang === '' || Number(manUang) < 0) {
      setManErr('Pilih paket dan isi nominal uang (0 atau lebih).');
      return;
    }
    try {
      const next = await api.setUangManual(manPkId, Number(manUang));
      onStateChange(next);
      setManUang('');
    } catch (err) {
      setManErr(err instanceof ApiError ? err.message : 'Gagal menyimpan uang dibagikan.');
    }
  };

  const handleResetUangManual = async (paketId: string) => {
    try {
      const next = await api.setUangManual(paketId, null);
      onStateChange(next);
    } catch {
      // handled silently
    }
  };

  const handleRemoveItem = async (paketId: string, barangId: string) => {
    try {
      const next = await api.removePaketItem(paketId, barangId);
      onStateChange(next);
    } catch {
      // handled silently
    }
  };

  const confirmDeleteBarang = async () => {
    if (!deleteBarangTarget) return;
    try {
      const next = await api.deleteBarang(deleteBarangTarget.id);
      onStateChange(next);
    } finally {
      setDeleteBarangTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Input Barang">
          <form onSubmit={handleAddBarang} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Nama Barang
                <input
                  type="text"
                  value={brName}
                  onChange={(e) => setBrName(e.target.value)}
                  placeholder="Contoh: Beras 5 kg"
                  className={inputCls}
                />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Harga di Paket (Rp)
                <input
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={brHp}
                  onChange={(e) => setBrHp(e.target.value)}
                  className={inputCls}
                />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Harga Perkiraan Belanja (Rp)
                <input
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={brHs}
                  onChange={(e) => setBrHs(e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>
            <FormError message={brErr} />
            <button type="submit" className={btnPrimaryCls}>
              Simpan Barang
            </button>
          </form>
        </Card>

        <Card title="Update Harga Perkiraan Belanja">
          <form onSubmit={handleUpdateHs} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Barang
                <select
                  value={updBarangId}
                  onChange={(e) => setUpdBarangId(e.target.value)}
                  className={selectCls}
                >
                  {state.br.length === 0 && <option value="">Belum ada barang</option>}
                  {state.br.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.n}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Harga Perkiraan Baru (Rp)
                <input
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={updHs}
                  onChange={(e) => setUpdHs(e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>
            <FormError message={updErr} />
            <button type="submit" disabled={state.br.length === 0} className={btnPrimaryCls}>
              Simpan Harga
            </button>
          </form>
        </Card>
      </div>

      <Card
        title="Daftar Master Barang"
        subtitle="Selisih = harga perkiraan belanja dikurangi harga di paket. Merah (+) berarti belanja lebih mahal."
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Nama Barang</th>
                <th className="py-2.5 pr-4 text-right">Harga di Paket</th>
                <th className="py-2.5 pr-4 text-right">Perkiraan Belanja</th>
                <th className="py-2.5 pr-4 text-right">Selisih</th>
                <th className="py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {state.br.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    Belum ada barang terdaftar.
                  </td>
                </tr>
              ) : (
                state.br.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">{b.n}</td>
                    <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300">
                      {rp(b.hp)}
                    </td>
                    <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300">
                      {rp(b.hs)}
                    </td>
                    <td className="py-2.5 pr-4 text-right">
                      <DeltaAmount amount={b.hs - b.hp} formatFn={rp} />
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteBarangTarget({ id: b.id, n: b.n })}
                        className={btnDangerCls}
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Masukkan Barang ke Paket">
          <form onSubmit={handleAddItemToPaket} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Paket
                <select value={addPkId} onChange={(e) => setAddPkId(e.target.value)} className={selectCls}>
                  {nonUangPaket.length === 0 && <option value="">Tidak ada paket barang</option>}
                  {nonUangPaket.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.n}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Barang
                <select value={addBrId} onChange={(e) => setAddBrId(e.target.value)} className={selectCls}>
                  {state.br.length === 0 && <option value="">Belum ada barang</option>}
                  {state.br.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.n}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Jumlah
                <input
                  type="number"
                  min="1"
                  step="any"
                  inputMode="decimal"
                  value={addQty}
                  onChange={(e) => setAddQty(e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>
            <FormError message={addErr} />
            <button
              type="submit"
              disabled={nonUangPaket.length === 0 || state.br.length === 0}
              className={btnPrimaryCls}
            >
              Masukkan ke Paket
            </button>
          </form>
        </Card>

        <Card title="Uang yang Dibagikan per Anggota">
          <form onSubmit={handleSetUangManual} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Paket
                <select value={manPkId} onChange={(e) => setManPkId(e.target.value)} className={selectCls}>
                  {uangPaket.length === 0 && <option value="">Tidak ada paket uang</option>}
                  {uangPaket.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.n}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Nominal Uang (Rp)
                <input
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={manUang}
                  onChange={(e) => setManUang(e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>
            <FormError message={manErr} />
            <button type="submit" disabled={uangPaket.length === 0} className={btnPrimaryCls}>
              Simpan Uang Dibagikan
            </button>
          </form>

          <div className="mt-5 overflow-x-auto border-t border-slate-100 pt-4 dark:border-slate-800">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2 pr-4">Paket</th>
                  <th className="py-2 pr-4">Jenis</th>
                  <th className="py-2 pr-4 text-right">Uang Dibagikan</th>
                  <th className="py-2 text-right">Mode</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {uangPaket.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-4 font-medium text-slate-900 dark:text-slate-100">{p.n}</td>
                    <td className="py-2 pr-4 text-slate-600 dark:text-slate-300">{p.jenis}</td>
                    <td className="font-mono-num py-2 pr-4 text-right text-slate-900 dark:text-slate-100">
                      {rp(splitPaket(p, p.hargaJual, state.br).u)}
                    </td>
                    <td className="py-2 text-right text-xs text-slate-500 dark:text-slate-400">
                      {p.uangMan == null ? (
                        'Otomatis'
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleResetUangManual(p.id)}
                          className="font-medium text-teal-700 hover:underline dark:text-teal-400"
                        >
                          Manual (Reset)
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card
        title="Total Harga Paket (Barang + Uang)"
        subtitle="Selisih = Total Barang + Uang dikurangi Harga Jual. Merah (+) berarti isi paket melebihi Harga Jual."
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Paket</th>
                <th className="py-2.5 pr-4 text-right">Barang (Harga Paket)</th>
                <th className="py-2.5 pr-4 text-right">Uang Dibagikan</th>
                <th className="py-2.5 pr-4 text-right">Total Barang + Uang</th>
                <th className="py-2.5 pr-4 text-right">Harga Jual</th>
                <th className="py-2.5 text-right">Selisih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {state.pk.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    Belum ada paket.
                  </td>
                </tr>
              ) : (
                state.pk.map((p) => {
                  const bg = itemsHargaPaket(p, state.br);
                  const u = splitPaket(p, p.hargaJual, state.br).u;
                  const total = bg + u;
                  return (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">{p.n}</td>
                      <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300">
                        {rp(bg)}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300">
                        {rp(u)}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right font-semibold text-slate-900 dark:text-slate-100">
                        {rp(total)}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300">
                        {rp(p.hargaJual)}
                      </td>
                      <td className="py-2.5 text-right">
                        <DeltaAmount amount={total - p.hargaJual} formatFn={rp} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card
        title="Isi Barang Tiap Paket"
        subtitle="Jika paket berisi barang, kebutuhan belanja di Dashboard memakai total Harga Perkiraan Saat Belanja."
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Paket</th>
                <th className="py-2.5 pr-4">Barang</th>
                <th className="py-2.5 pr-4 text-right">Jumlah</th>
                <th className="py-2.5 pr-4 text-right">Harga di Paket</th>
                <th className="py-2.5 pr-4 text-right">Perkiraan Belanja</th>
                <th className="py-2.5 pr-4 text-right">Selisih</th>
                <th className="py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {state.pk.filter((p) => (p.items || []).length > 0).length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    Belum ada barang yang dimasukkan ke paket.
                  </td>
                </tr>
              ) : (
                state.pk
                  .filter((p) => (p.items || []).length > 0)
                  .map((p) => {
                    const tp = sum(p.items, (i) => i.q * (byId(state.br, i.b)?.hp ?? 0));
                    const ts = itemsHargaBelanja(p, state.br);
                    return (
                      <React.Fragment key={p.id}>
                        {p.items.map((item) => {
                          const b = byId(state.br, item.b);
                          if (!b) return null;
                          return (
                            <tr key={`${p.id}:${b.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              <td className="py-2.5 pr-4 text-slate-900 dark:text-slate-100">{p.n}</td>
                              <td className="py-2.5 pr-4 text-slate-700 dark:text-slate-300">{b.n}</td>
                              <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300">
                                {item.q}
                              </td>
                              <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300">
                                {rp(b.hp * item.q)}
                              </td>
                              <td className="font-mono-num py-2.5 pr-4 text-right text-slate-700 dark:text-slate-300">
                                {rp(b.hs * item.q)}
                              </td>
                              <td className="py-2.5 pr-4 text-right">
                                <DeltaAmount amount={(b.hs - b.hp) * item.q} formatFn={rp} />
                              </td>
                              <td className="py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveItem(p.id, b.id)}
                                  className={btnDangerCls}
                                >
                                  Hapus
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                        <tr className="bg-slate-50/80 font-semibold dark:bg-slate-800/50">
                          <td className="py-2.5 pr-4 text-slate-900 dark:text-slate-100" colSpan={3}>
                            Total {p.n}
                          </td>
                          <td className="font-mono-num py-2.5 pr-4 text-right text-slate-900 dark:text-slate-100">
                            {rp(tp)}
                          </td>
                          <td className="font-mono-num py-2.5 pr-4 text-right text-slate-900 dark:text-slate-100">
                            {rp(ts)}
                          </td>
                          <td className="py-2.5 pr-4 text-right">
                            <DeltaAmount amount={ts - tp} formatFn={rp} />
                          </td>
                          <td />
                        </tr>
                      </React.Fragment>
                    );
                  })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteBarangTarget)}
        title="Hapus Barang"
        message={`Hapus barang "${deleteBarangTarget?.n ?? ''}"? Barang ini juga akan dihapus dari seluruh paket terkait.`}
        confirmLabel="Hapus Barang"
        danger
        onConfirm={confirmDeleteBarang}
        onCancel={() => setDeleteBarangTarget(null)}
      />
    </div>
  );
}
