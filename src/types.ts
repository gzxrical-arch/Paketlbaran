export type PaketJenis = 'Uang + Barang' | 'Uang Saja' | 'Barang Saja';
export type MemberStatus = 'Menunggu Verifikasi' | 'Aktif' | 'Dibagikan';
export type PaymentStatus = 'Diterima' | 'Belum disetor ke admin';

export interface PaketItem {
  b: string; // barang id
  q: number; // quantity
}

export interface HargaBagiLog {
  t: string; // YYYY-MM-DD
  v: number;
}

export interface Paket {
  id: string;
  n: string;
  jenis: PaketJenis;
  iuran: number;
  tenor: number;
  hargaJual: number;
  hargaBagi: number;
  hbLog: HargaBagiLog[];
  items: PaketItem[];
  uangMan?: number | null;
  brg?: string;
}

export interface Barang {
  id: string;
  n: string;
  hp: number; // harga di paket
  hs: number; // harga perkiraan saat belanja
}

export interface Rekening {
  id: string;
  n: string;
  s0?: number;
}

export interface Reseller {
  id: string;
  n: string;
  hp: string;
  un: string;
  pct: number;
}

export interface Anggota {
  id: string;
  n: string;
  hp: string;
  al: string;
  pk: string;
  t0: string;
  cat?: string;
  r: string;
  s: MemberStatus;
  hb?: number | null;
  tb?: string | null;
}

export interface Setoran {
  id: string;
  m: string; // member id
  t: string; // date YYYY-MM-DD
  a: number; // nominal
  d: string; // 'cash' or bank id
  st: PaymentStatus;
  cat?: string;
  by: string; // 'admin' or reseller id
}

export interface Mutasi {
  id: string;
  t: string;
  from: string;
  to: string;
  a: number;
  cat?: string;
}

export interface AppDataState {
  pk: Paket[];
  br: Barang[];
  bk: Rekening[];
  rs: Reseller[];
  mb: Anggota[];
  py: Setoran[];
  mt: Mutasi[];
  version: number;
  adminPasscodeManagedByEnv?: boolean;
}

export interface AuthUser {
  role: 'admin' | 'rs';
  id: string;
  name: string;
}

export interface DashboardFilter {
  f: string;
  e: string;
  j: string;
  r: string;
  a: string;
}
