import type {
  Anggota,
  AppDataState,
  Barang,
  DashboardFilter,
  Paket,
  PaketJenis,
} from '../types';

export const PAKET_JENIS: PaketJenis[] = ['Uang + Barang', 'Uang Saja', 'Barang Saja'];

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function rp(n: number | null | undefined): string {
  return 'Rp ' + Math.round(n || 0).toLocaleString('id-ID');
}

export function byId<T extends { id: string }>(arr: T[], id: string | undefined | null): T | undefined {
  if (!id) return undefined;
  return arr.find((x) => x.id === id);
}

export function sum<T>(arr: T[], fn: (item: T) => number): number {
  return arr.reduce((acc, item) => acc + fn(item), 0);
}

export interface AccountOption {
  id: string;
  n: string;
}

export function getAccounts(state: AppDataState): AccountOption[] {
  return [{ id: 'cash', n: 'Cash' }, ...state.bk.map((b) => ({ id: b.id, n: b.n }))];
}

export function getAccountName(state: AppDataState, id: string): string {
  const labels: Record<string, string> = {
    belanja: 'Pembelanjaan Barang',
    bagi: 'Uang Dibagikan',
    komisi: 'Potongan Reseller',
  };
  if (labels[id]) return labels[id];
  return getAccounts(state).find((a) => a.id === id)?.n ?? '-';
}

export function getBalance(state: AppDataState, accountId: string): number {
  const s0 = byId(state.bk, accountId)?.s0 ?? 0;
  const incomingPy = sum(
    state.py.filter((y) => y.d === accountId),
    (y) => y.a
  );
  const incomingMt = sum(
    state.mt.filter((t) => t.to === accountId),
    (t) => t.a
  );
  const outgoingMt = sum(
    state.mt.filter((t) => t.from === accountId),
    (t) => t.a
  );
  return s0 + incomingPy + incomingMt - outgoingMt;
}

export function itemsText(paket: Paket, barangList: Barang[]): string {
  return (paket.items || [])
    .map((item) => {
      const b = byId(barangList, item.b);
      return b ? `${item.q}× ${b.n}` : '';
    })
    .filter(Boolean)
    .join(', ');
}

export function itemsHargaPaket(paket: Paket, barangList: Barang[]): number {
  return sum(paket.items || [], (i) => i.q * (byId(barangList, i.b)?.hp ?? 0));
}

export function itemsHargaBelanja(paket: Paket, barangList: Barang[]): number {
  return sum(paket.items || [], (i) => i.q * (byId(barangList, i.b)?.hs ?? 0));
}

export function hargaBagiOrJual(paket: Paket): number {
  return paket.hargaBagi || paket.hargaJual;
}

export function splitPaket(
  paket: Paket,
  total: number,
  barangList: Barang[]
): { u: number; b: number } {
  const u =
    paket.jenis === 'Barang Saja'
      ? 0
      : paket.uangMan != null
        ? paket.uangMan
        : paket.jenis === 'Uang Saja'
          ? total
          : Math.min(Math.max(0, paket.hargaJual - itemsHargaPaket(paket, barangList)), total);
  const bi = itemsHargaBelanja(paket, barangList);
  const b = paket.jenis !== 'Uang Saja' && bi > 0 ? bi : total - u;
  return { u, b };
}

export function memberTotalHarga(member: Anggota, state: AppDataState): number {
  const p = byId(state.pk, member.pk);
  if (!p) return 0;
  return member.hb != null ? member.hb : hargaBagiOrJual(p);
}

export function memberPaid(memberId: string, state: AppDataState): number {
  return sum(
    state.py.filter((y) => y.m === memberId),
    (y) => y.a
  );
}

export function memberTarget(member: Anggota, state: AppDataState): number {
  const p = byId(state.pk, member.pk);
  return p ? p.iuran * p.tenor : 0;
}

export function getPaketName(state: AppDataState, paketId: string): string {
  return byId(state.pk, paketId)?.n ?? '-';
}

export function getResellerName(state: AppDataState, resellerId: string): string {
  return byId(state.rs, resellerId)?.n ?? 'Admin';
}

export function normalizeWaPhone(hp: string): string {
  const digits = String(hp).replace(/\D/g, '');
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  return digits;
}

export function buildWaReceiptUrl(
  member: Anggota,
  paymentAmount: number,
  paymentDate: string,
  totalPaid: number,
  remaining: number
): string {
  const text = `Kwitansi iuran - ${member.n} - ${paymentDate} - Setoran ${rp(paymentAmount)} - Total terbayar ${rp(totalPaid)} - Sisa ${rp(remaining)}`;
  return `https://wa.me/${normalizeWaPhone(member.hp)}?text=${encodeURIComponent(text)}`;
}

export interface DashboardCalcResult {
  ms: Anggota[];
  py: AppDataState['py'];
  br: number;
  ur: number;
  be: number;
  ue: number;
  km: number;
  col: number;
}

export function calculateDashboard(
  state: AppDataState,
  filter: DashboardFilter
): DashboardCalcResult {
  const ms = state.mb.filter(
    (m) =>
      (!filter.j || byId(state.pk, m.pk)?.jenis === filter.j) &&
      (!filter.r || m.r === filter.r)
  );
  const memberIds = new Set(ms.map((m) => m.id));
  const py = state.py.filter(
    (y) =>
      memberIds.has(y.m) &&
      (!filter.a || y.d === filter.a) &&
      (!filter.f || y.t >= filter.f) &&
      (!filter.e || y.t <= filter.e)
  );

  let br = 0;
  let ur = 0;
  let be = 0;
  let ue = 0;
  let km = 0;

  ms.filter((m) => m.s !== 'Menunggu Verifikasi').forEach((m) => {
    const p = byId(state.pk, m.pk);
    if (!p) return;
    const s = splitPaket(p, memberTotalHarga(m, state), state.br);
    if (m.s === 'Dibagikan') {
      br += s.b;
      ur += s.u;
    } else {
      be += s.b;
      ue += s.u;
    }
    const memberPayments = sum(
      py.filter((y) => y.m === m.id),
      (y) => y.a
    );
    const pct = byId(state.rs, m.r)?.pct ?? 0;
    km += (memberPayments * pct) / 100;
  });

  return {
    ms,
    py,
    br,
    ur,
    be,
    ue,
    km,
    col: sum(py, (y) => y.a),
  };
}

export function buildPaymentsTsv(state: AppDataState): string {
  const header = ['Tanggal', 'Anggota', 'Paket', 'Reseller', 'Nominal', 'Tujuan', 'Status'].join('\t');
  const rows = state.py.map((y) => {
    const m = byId(state.mb, y.m);
    return [
      y.t,
      m?.n ?? '-',
      m ? getPaketName(state, m.pk) : '-',
      m ? getResellerName(state, m.r) : 'Admin',
      y.a,
      getAccountName(state, y.d),
      y.st,
    ].join('\t');
  });
  return [header, ...rows].join('\n');
}
