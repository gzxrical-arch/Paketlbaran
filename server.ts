import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { type NextFunction, type Request, type Response } from 'express';

type PaketJenis = 'Uang + Barang' | 'Uang Saja' | 'Barang Saja';
type MemberStatus = 'Menunggu Verifikasi' | 'Aktif' | 'Dibagikan';
type PaymentStatus = 'Diterima' | 'Belum disetor ke admin';

interface StoredPaket {
  id: string;
  n: string;
  jenis: PaketJenis;
  iuran: number;
  tenor: number;
  hargaJual: number;
  hargaBagi: number;
  hbLog: { t: string; v: number }[];
  items: { b: string; q: number }[];
  uangMan?: number | null;
  brg?: string;
}

interface StoredBarang {
  id: string;
  n: string;
  hp: number;
  hs: number;
}

interface StoredRekening {
  id: string;
  n: string;
  s0?: number;
}

interface StoredReseller {
  id: string;
  n: string;
  hp: string;
  un: string;
  pct: number;
  pinHash: string;
}

interface StoredAnggota {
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

interface StoredSetoran {
  id: string;
  m: string;
  t: string;
  a: number;
  d: string;
  st: PaymentStatus;
  cat?: string;
  by: string;
}

interface StoredMutasi {
  id: string;
  t: string;
  from: string;
  to: string;
  a: number;
  cat?: string;
}

interface StoredDatabase {
  pk: StoredPaket[];
  br: StoredBarang[];
  bk: StoredRekening[];
  rs: StoredReseller[];
  mb: StoredAnggota[];
  py: StoredSetoran[];
  mt: StoredMutasi[];
  adminPinHash: string | null;
  version: number;
}

interface AuthPayload {
  role: 'admin' | 'rs';
  id: string;
  name: string;
  exp: number;
}

interface AuthedRequest extends Request {
  auth?: AuthPayload;
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'paketan-db.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

const VALID_JENIS: PaketJenis[] = ['Uang + Barang', 'Uang Saja', 'Barang Saja'];

function uid(): string {
  return crypto.randomBytes(5).toString('hex');
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecret(plain: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  const derived = crypto.scryptSync(plain, salt, 64);
  const expected = Buffer.from(hashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyEnvPasscode(candidate: string, envPasscode: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(a, b);
}

function signToken(payload: AuthPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): AuthPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AuthPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    if (parsed.role !== 'admin' && parsed.role !== 'rs') return null;
    return parsed;
  } catch {
    return null;
  }
}

function createEmptyDb(): StoredDatabase {
  return {
    pk: [],
    br: [],
    bk: [],
    rs: [],
    mb: [],
    py: [],
    mt: [],
    adminPinHash: null,
    version: 1,
  };
}

function loadDb(): StoredDatabase {
  try {
    if (!fs.existsSync(DB_PATH)) {
      return createEmptyDb();
    }
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredDatabase>;
    return {
      pk: Array.isArray(parsed.pk) ? parsed.pk : [],
      br: Array.isArray(parsed.br) ? parsed.br : [],
      bk: Array.isArray(parsed.bk) ? parsed.bk : [],
      rs: Array.isArray(parsed.rs) ? parsed.rs : [],
      mb: Array.isArray(parsed.mb) ? parsed.mb : [],
      py: Array.isArray(parsed.py) ? parsed.py : [],
      mt: Array.isArray(parsed.mt) ? parsed.mt : [],
      adminPinHash: typeof parsed.adminPinHash === 'string' ? parsed.adminPinHash : null,
      version: typeof parsed.version === 'number' ? parsed.version : 1,
    };
  } catch {
    return createEmptyDb();
  }
}

let db: StoredDatabase = loadDb();
let writeChain: Promise<void> = Promise.resolve();

function persistDb(): Promise<void> {
  db.version += 1;
  const snapshot = JSON.stringify(db, null, 2);
  writeChain = writeChain.then(async () => {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = path.resolve(DATA_DIR, `paketan-db.${process.pid}.tmp`);
    fs.writeFileSync(tmpPath, snapshot, 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
  });
  return writeChain;
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function hasAdminPasscodeConfigured(): boolean {
  return getEnvAdminPasscode().length > 0 || Boolean(db.adminPinHash);
}

function getAccountBalance(accountId: string): number {
  const bank = db.bk.find((b) => b.id === accountId);
  const s0 = bank?.s0 ?? 0;
  const incomingPy = db.py.filter((y) => y.d === accountId).reduce((s, y) => s + y.a, 0);
  const incomingMt = db.mt.filter((t) => t.to === accountId).reduce((s, t) => s + t.a, 0);
  const outgoingMt = db.mt.filter((t) => t.from === accountId).reduce((s, t) => s + t.a, 0);
  return s0 + incomingPy + incomingMt - outgoingMt;
}

function sanitizeStateForUser(auth: AuthPayload) {
  const adminManagedByEnv = getEnvAdminPasscode().length > 0;
  if (auth.role === 'admin') {
    return {
      pk: db.pk,
      br: db.br,
      bk: db.bk,
      rs: db.rs.map(({ pinHash: _unused, ...rest }) => rest),
      mb: db.mb,
      py: db.py,
      mt: db.mt,
      version: db.version,
      adminPasscodeManagedByEnv: adminManagedByEnv,
    };
  }

  const ownMembers = db.mb.filter((m) => m.r === auth.id);
  const ownMemberIds = new Set(ownMembers.map((m) => m.id));
  const ownPayments = db.py.filter((y) => ownMemberIds.has(y.m));
  const selfReseller = db.rs
    .filter((r) => r.id === auth.id)
    .map(({ pinHash: _unused, ...rest }) => rest);

  return {
    pk: db.pk,
    br: db.br,
    bk: db.bk.map((b) => ({ id: b.id, n: b.n })),
    rs: selfReseller,
    mb: ownMembers,
    py: ownPayments,
    mt: [],
    version: db.version,
  };
}

function isValidNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function toPosNumber(v: unknown): number | null {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

function toNonNegNumber(v: unknown): number | null {
  if (v === '' || v === null || v === undefined) return null;
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

function cleanStr(v: unknown, maxLen = 200): string {
  if (typeof v !== 'string') return '';
  return v.trim().slice(0, maxLen);
}

function isValidDateStr(v: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(v);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  const requireAuth = (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Sesi login diperlukan.' });
      return;
    }
    const token = header.slice(7).trim();
    const payload = verifyToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Sesi telah berakhir. Silakan masuk kembali.' });
      return;
    }
    if (payload.role === 'rs') {
      const reseller = db.rs.find((r) => r.id === payload.id);
      if (!reseller) {
        res.status(401).json({ error: 'Akun reseller tidak ditemukan.' });
        return;
      }
      payload.name = reseller.n;
    }
    req.auth = payload;
    next();
  };

  const requireAdmin = (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.auth || req.auth.role !== 'admin') {
      res.status(403).json({ error: 'Akses ditolak. Hanya Admin Utama yang diizinkan.' });
      return;
    }
    next();
  };

  // Auth routes
  app.get('/api/auth/status', (_req, res) => {
    res.json({
      needsAdminSetup: !hasAdminPasscodeConfigured(),
      adminManagedByEnv: getEnvAdminPasscode().length > 0,
    });
  });

  app.post('/api/auth/setup-admin', async (req, res) => {
    if (hasAdminPasscodeConfigured()) {
      res.status(409).json({ error: 'PIN Admin sudah dikonfigurasi.' });
      return;
    }
    const passcode = cleanStr(req.body?.passcode, 100);
    if (passcode.length < 4) {
      res.status(400).json({ error: 'PIN / password Admin minimal 4 karakter.' });
      return;
    }
    db.adminPinHash = hashSecret(passcode);
    await persistDb();
    const user: AuthPayload = {
      role: 'admin',
      id: 'admin',
      name: 'Admin Utama',
      exp: Date.now() + TOKEN_TTL_MS,
    };
    res.json({ token: signToken(user), user: { role: 'admin', id: 'admin', name: 'Admin Utama' } });
  });

  app.post('/api/auth/login', (req, res) => {
    const username = cleanStr(req.body?.username, 80).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!username || !password) {
      res.status(400).json({ error: 'Username dan password wajib diisi.' });
      return;
    }

    if (username === 'admin') {
      const envPass = getEnvAdminPasscode();
      let ok = false;
      if (envPass.length > 0) {
        ok = verifyEnvPasscode(password, envPass);
      } else if (db.adminPinHash) {
        ok = verifySecret(password, db.adminPinHash);
      } else {
        res.status(400).json({ error: 'PIN Admin belum dibuat. Silakan selesaikan setup awal.' });
        return;
      }
      if (!ok) {
        res.status(401).json({ error: 'Username atau password salah.' });
        return;
      }
      const user: AuthPayload = {
        role: 'admin',
        id: 'admin',
        name: 'Admin Utama',
        exp: Date.now() + TOKEN_TTL_MS,
      };
      res.json({ token: signToken(user), user: { role: 'admin', id: 'admin', name: 'Admin Utama' } });
      return;
    }

    const reseller = db.rs.find((r) => (r.un || r.n).toLowerCase() === username);
    if (!reseller || !verifySecret(password, reseller.pinHash)) {
      res.status(401).json({ error: 'Username atau password salah.' });
      return;
    }
    const user: AuthPayload = {
      role: 'rs',
      id: reseller.id,
      name: reseller.n,
      exp: Date.now() + TOKEN_TTL_MS,
    };
    res.json({ token: signToken(user), user: { role: 'rs', id: reseller.id, name: reseller.n } });
  });

  app.post('/api/auth/change-admin-pin', requireAuth, requireAdmin, async (req, res) => {
    if (getEnvAdminPasscode().length > 0) {
      res.status(400).json({ error: 'PIN Admin diatur melalui variabel lingkungan server (ADMIN_PASSCODE).' });
      return;
    }
    const newPin = cleanStr(req.body?.newPin, 100);
    if (newPin.length < 4) {
      res.status(400).json({ error: 'PIN baru minimal 4 karakter.' });
      return;
    }
    db.adminPinHash = hashSecret(newPin);
    await persistDb();
    res.json({ ok: true });
  });

  // State & sync routes
  app.get('/api/state/version', requireAuth, (req: AuthedRequest, res) => {
    res.json({ version: db.version });
  });

  app.get('/api/state', requireAuth, (req: AuthedRequest, res) => {
    res.json(sanitizeStateForUser(req.auth!));
  });

  // Paket routes (Admin)
  app.post('/api/paket', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const n = cleanStr(req.body?.n, 120);
    const jenis = req.body?.jenis as PaketJenis;
    const iuran = toPosNumber(req.body?.iuran);
    const tenor = toPosNumber(req.body?.tenor);
    if (!n || !VALID_JENIS.includes(jenis) || !iuran || !tenor) {
      res.status(400).json({ error: 'Nama paket, jenis, iuran harian (>0), dan tenor (>0) wajib diisi.' });
      return;
    }
    const paket: StoredPaket = {
      id: uid(),
      n,
      jenis,
      iuran,
      tenor: Math.round(tenor),
      hargaJual: iuran * Math.round(tenor),
      hargaBagi: 0,
      hbLog: [],
      items: [],
    };
    db.pk.push(paket);
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.put('/api/paket/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const paket = db.pk.find((p) => p.id === req.params.id);
    if (!paket) {
      res.status(404).json({ error: 'Paket tidak ditemukan.' });
      return;
    }
    const n = cleanStr(req.body?.n, 120);
    const iuran = toPosNumber(req.body?.iuran);
    const tenor = toPosNumber(req.body?.tenor);
    if (!n || !iuran || !tenor) {
      res.status(400).json({ error: 'Nama paket, iuran, dan tenor harus lebih dari 0.' });
      return;
    }
    paket.n = n;
    paket.iuran = iuran;
    paket.tenor = Math.round(tenor);
    paket.hargaJual = paket.iuran * paket.tenor;
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.delete('/api/paket/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const id = req.params.id;
    if (db.mb.some((m) => m.pk === id)) {
      res.status(400).json({ error: 'Paket masih dipakai oleh anggota.' });
      return;
    }
    db.pk = db.pk.filter((p) => p.id !== id);
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.post('/api/paket/:id/harga-bagi', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const paket = db.pk.find((p) => p.id === req.params.id);
    const v = toPosNumber(req.body?.v);
    if (!paket || !v) {
      res.status(400).json({ error: 'Pilih paket dan isi harga > 0.' });
      return;
    }
    paket.hbLog = paket.hbLog || [];
    paket.hbLog.push({ t: today(), v });
    paket.hargaBagi = v;
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.post('/api/paket/:id/uang-manual', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const paket = db.pk.find((p) => p.id === req.params.id);
    if (!paket) {
      res.status(404).json({ error: 'Paket tidak ditemukan.' });
      return;
    }
    if (req.body?.reset === true) {
      paket.uangMan = null;
      await persistDb();
      res.json(sanitizeStateForUser(req.auth!));
      return;
    }
    const u = toNonNegNumber(req.body?.u);
    if (u === null) {
      res.status(400).json({ error: 'Pilih paket dan isi nominal uang (0 atau lebih).' });
      return;
    }
    paket.uangMan = u;
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.post('/api/paket/:id/items', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const paket = db.pk.find((p) => p.id === req.params.id);
    const barang = db.br.find((b) => b.id === req.body?.b);
    const q = toPosNumber(req.body?.q);
    if (!paket || !barang || !q) {
      res.status(400).json({ error: 'Pilih paket, barang, dan jumlah > 0.' });
      return;
    }
    if (paket.jenis === 'Uang Saja') {
      res.status(400).json({ error: 'Paket Uang Saja tidak berisi barang.' });
      return;
    }
    paket.items = paket.items || [];
    const existing = paket.items.find((i) => i.b === barang.id);
    if (existing) existing.q += q;
    else paket.items.push({ b: barang.id, q });
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.delete('/api/paket/:id/items/:barangId', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const paket = db.pk.find((p) => p.id === req.params.id);
    if (!paket) {
      res.status(404).json({ error: 'Paket tidak ditemukan.' });
      return;
    }
    paket.items = (paket.items || []).filter((i) => i.b !== req.params.barangId);
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  // Barang routes (Admin)
  app.post('/api/barang', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const n = cleanStr(req.body?.n, 120);
    const hp = toPosNumber(req.body?.hp);
    const hs = toPosNumber(req.body?.hs);
    if (!n || !hp || !hs) {
      res.status(400).json({ error: 'Nama barang, harga di paket, dan harga perkiraan belanja (>0) wajib diisi.' });
      return;
    }
    db.br.push({ id: uid(), n, hp, hs });
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.put('/api/barang/:id/harga-belanja', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const barang = db.br.find((b) => b.id === req.params.id);
    const hs = toPosNumber(req.body?.hs);
    if (!barang || !hs) {
      res.status(400).json({ error: 'Pilih barang dan isi harga > 0.' });
      return;
    }
    barang.hs = hs;
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.delete('/api/barang/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const id = req.params.id;
    db.br = db.br.filter((b) => b.id !== id);
    db.pk.forEach((p) => {
      p.items = (p.items || []).filter((i) => i.b !== id);
    });
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  // Reseller routes (Admin)
  app.post('/api/reseller', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const n = cleanStr(req.body?.n, 120);
    const hp = cleanStr(req.body?.hp, 40);
    const un = cleanStr(req.body?.un, 60);
    const pin = typeof req.body?.pin === 'string' ? req.body.pin : '';
    const pct = toNonNegNumber(req.body?.pct);
    if (!n || !un || pin.length < 4) {
      res.status(400).json({ error: 'Nama, username, dan password (min. 4 karakter) wajib diisi.' });
      return;
    }
    const lowerUn = un.toLowerCase();
    if (lowerUn === 'admin' || db.rs.some((x) => (x.un || x.n).toLowerCase() === lowerUn)) {
      res.status(400).json({ error: 'Username sudah dipakai.' });
      return;
    }
    if (pct === null || pct > 100) {
      res.status(400).json({ error: 'Persentase harus antara 0–100.' });
      return;
    }
    db.rs.push({ id: uid(), n, hp, un, pct, pinHash: hashSecret(pin) });
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.put('/api/reseller/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const reseller = db.rs.find((x) => x.id === req.params.id);
    if (!reseller) {
      res.status(404).json({ error: 'Reseller tidak ditemukan.' });
      return;
    }
    const n = cleanStr(req.body?.n, 120);
    const hp = cleanStr(req.body?.hp, 40);
    const un = cleanStr(req.body?.un, 60);
    const pct = toNonNegNumber(req.body?.pct);
    const newPin = typeof req.body?.pin === 'string' ? req.body.pin : '';
    if (!n || !un || pct === null || pct > 100) {
      res.status(400).json({ error: 'Nama, username, dan persentase (0–100) wajib diisi dengan benar.' });
      return;
    }
    const lowerUn = un.toLowerCase();
    if (lowerUn === 'admin' || db.rs.some((x) => x.id !== reseller.id && (x.un || x.n).toLowerCase() === lowerUn)) {
      res.status(400).json({ error: 'Username sudah dipakai reseller lain.' });
      return;
    }
    if (newPin && newPin.length < 4) {
      res.status(400).json({ error: 'Password baru minimal 4 karakter.' });
      return;
    }
    reseller.n = n;
    reseller.hp = hp;
    reseller.un = un;
    reseller.pct = pct;
    if (newPin) {
      reseller.pinHash = hashSecret(newPin);
    }
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.put('/api/reseller/:id/pct', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const reseller = db.rs.find((x) => x.id === req.params.id);
    const pct = toNonNegNumber(req.body?.pct);
    if (!reseller || pct === null || pct > 100) {
      res.status(400).json({ error: 'Isi persentase 0–100.' });
      return;
    }
    reseller.pct = pct;
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.delete('/api/reseller/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const id = req.params.id;
    if (db.mb.some((m) => m.r === id)) {
      res.status(400).json({ error: 'Reseller masih memiliki anggota terdaftar.' });
      return;
    }
    db.rs = db.rs.filter((x) => x.id !== id);
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  // Bank routes (Admin)
  app.post('/api/bank', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const n = cleanStr(req.body?.n, 120);
    if (!n) {
      res.status(400).json({ error: 'Nama bank / no. rekening wajib diisi.' });
      return;
    }
    db.bk.push({ id: uid(), n });
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.delete('/api/bank/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const id = req.params.id;
    if (db.py.some((y) => y.d === id) || db.mt.some((t) => t.from === id || t.to === id)) {
      res.status(400).json({ error: 'Rekening sudah dipakai transaksi, tidak bisa dihapus.' });
      return;
    }
    db.bk = db.bk.filter((b) => b.id !== id);
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  // Member routes
  app.post('/api/member', requireAuth, async (req: AuthedRequest, res) => {
    const n = cleanStr(req.body?.n, 120);
    const hp = cleanStr(req.body?.hp, 40);
    const al = cleanStr(req.body?.al, 240);
    const pk = cleanStr(req.body?.pk, 40);
    const t0 = cleanStr(req.body?.t0, 20);
    const cat = cleanStr(req.body?.cat, 400);

    if (!n || !hp || !al || !pk || !isValidDateStr(t0)) {
      res.status(400).json({ error: 'Nama, HP, alamat, paket, dan tanggal mulai wajib diisi.' });
      return;
    }
    if (!db.pk.some((p) => p.id === pk)) {
      res.status(400).json({ error: 'Pilih paket yang valid.' });
      return;
    }

    const isAdmin = req.auth!.role === 'admin';
    const requestedR = cleanStr(req.body?.r, 40);
    const r = isAdmin ? (db.rs.some((x) => x.id === requestedR) ? requestedR : '') : req.auth!.id;

    db.mb.push({
      id: uid(),
      n,
      hp,
      al,
      pk,
      t0,
      cat,
      r,
      s: isAdmin ? 'Aktif' : 'Menunggu Verifikasi',
    });
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.put('/api/member/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const member = db.mb.find((m) => m.id === req.params.id);
    if (!member) {
      res.status(404).json({ error: 'Anggota tidak ditemukan.' });
      return;
    }
    const n = cleanStr(req.body?.n, 120);
    const hp = cleanStr(req.body?.hp, 40);
    const al = cleanStr(req.body?.al, 240);
    if (!n || !hp || !al) {
      res.status(400).json({ error: 'Nama, No. HP, dan alamat wajib diisi.' });
      return;
    }
    member.n = n;
    member.hp = hp;
    member.al = al;
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.post('/api/member/:id/approve', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const member = db.mb.find((m) => m.id === req.params.id);
    if (!member) {
      res.status(404).json({ error: 'Anggota tidak ditemukan.' });
      return;
    }
    member.s = 'Aktif';
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.post('/api/member/:id/distribute', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const member = db.mb.find((m) => m.id === req.params.id);
    if (!member) {
      res.status(404).json({ error: 'Anggota tidak ditemukan.' });
      return;
    }
    if (member.s !== 'Aktif') {
      res.status(400).json({ error: 'Hanya anggota berstatus Aktif yang bisa ditandai Dibagikan.' });
      return;
    }
    const paket = db.pk.find((p) => p.id === member.pk);
    const lockedHarga = paket ? paket.hargaBagi || paket.hargaJual : 0;
    member.s = 'Dibagikan';
    member.hb = lockedHarga;
    member.tb = today();
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.delete('/api/member/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const id = req.params.id;
    db.mb = db.mb.filter((m) => m.id !== id);
    db.py = db.py.filter((y) => y.m !== id);
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  // Payment routes
  app.post('/api/payment', requireAuth, async (req: AuthedRequest, res) => {
    const mId = cleanStr(req.body?.m, 40);
    const t = cleanStr(req.body?.t, 20);
    const a = toPosNumber(req.body?.a);
    const d = cleanStr(req.body?.d, 40);
    const requestedSt = req.body?.st === 'Belum disetor ke admin' ? 'Belum disetor ke admin' : 'Diterima';
    const cat = cleanStr(req.body?.cat, 300);

    const member = db.mb.find((m) => m.id === mId);
    if (!member || member.s !== 'Aktif') {
      res.status(400).json({ error: 'Pilih anggota berstatus Aktif.' });
      return;
    }
    if (req.auth!.role === 'rs' && member.r !== req.auth!.id) {
      res.status(403).json({ error: 'Anda hanya dapat mencatat setoran anggota milik Anda.' });
      return;
    }
    if (!a) {
      res.status(400).json({ error: 'Nominal setoran harus lebih dari 0.' });
      return;
    }
    if (!isValidDateStr(t)) {
      res.status(400).json({ error: 'Tanggal bayar wajib diisi.' });
      return;
    }
    if (d !== 'cash' && !db.bk.some((b) => b.id === d)) {
      res.status(400).json({ error: 'Rekening tujuan tidak valid.' });
      return;
    }

    db.py.push({
      id: uid(),
      m: member.id,
      t,
      a,
      d,
      st: d !== 'cash' ? 'Diterima' : requestedSt,
      cat,
      by: req.auth!.role === 'admin' ? 'admin' : req.auth!.id,
    });
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.post('/api/payment/:id/receive', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const py = db.py.find((y) => y.id === req.params.id);
    if (!py) {
      res.status(404).json({ error: 'Data setoran tidak ditemukan.' });
      return;
    }
    py.st = 'Diterima';
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.delete('/api/payment/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    db.py = db.py.filter((y) => y.id !== req.params.id);
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  // Mutasi routes (Admin)
  app.post('/api/mutasi', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const t = cleanStr(req.body?.t, 20);
    const to = cleanStr(req.body?.to, 40);
    const a = toPosNumber(req.body?.a);
    const cat = cleanStr(req.body?.cat, 300);

    if (!isValidDateStr(t)) {
      res.status(400).json({ error: 'Tanggal mutasi wajib diisi.' });
      return;
    }
    if (!db.bk.some((b) => b.id === to)) {
      res.status(400).json({ error: 'Pilih bank tujuan yang valid.' });
      return;
    }
    if (!a) {
      res.status(400).json({ error: 'Nominal mutasi harus lebih dari 0.' });
      return;
    }
    const cashBalance = getAccountBalance('cash');
    if (a > cashBalance) {
      res.status(400).json({ error: `Saldo Cash tidak mencukupi (Rp ${Math.round(cashBalance).toLocaleString('id-ID')}).` });
      return;
    }

    db.mt.push({ id: uid(), t, from: 'cash', to, a, cat });
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  // Backup / Restore / Reset routes (Admin)
  app.get('/api/backup/export', requireAuth, requireAdmin, (_req, res) => {
    res.json({
      pk: db.pk,
      br: db.br,
      bk: db.bk,
      rs: db.rs.map(({ pinHash: _unused, ...rest }) => rest),
      mb: db.mb,
      py: db.py,
      mt: db.mt,
      exportedAt: new Date().toISOString(),
    });
  });

  app.post('/api/backup/restore', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const payload = req.body?.data as Record<string, unknown> | undefined;
    if (!payload || !Array.isArray(payload.pk)) {
      res.status(400).json({ error: 'Format cadangan tidak valid.' });
      return;
    }
    const rawRs = Array.isArray(payload.rs) ? (payload.rs as Record<string, unknown>[]) : [];
    const existingResellerMap = new Map(db.rs.map((r) => [r.id, r]));

    const restoredRs: StoredReseller[] = rawRs.map((r) => {
      const id = cleanStr(r.id, 40) || uid();
      const existing = existingResellerMap.get(id);
      const legacyPin = typeof r.pin === 'string' && r.pin.length >= 4 ? r.pin : '';
      let pinHash = existing?.pinHash || '';
      if (legacyPin) {
        pinHash = hashSecret(legacyPin);
      } else if (!pinHash) {
        // Require admin to set a password if importing a backup without hashes
        pinHash = hashSecret(crypto.randomBytes(16).toString('hex'));
      }
      return {
        id,
        n: cleanStr(r.n, 120) || 'Reseller',
        hp: cleanStr(r.hp, 40),
        un: cleanStr(r.un || r.n, 60),
        pct: isValidNumber(r.pct) ? Math.min(100, Math.max(0, r.pct)) : 0,
        pinHash,
      };
    });

    db.pk = payload.pk as StoredPaket[];
    db.br = Array.isArray(payload.br) ? (payload.br as StoredBarang[]) : [];
    db.bk = Array.isArray(payload.bk) ? (payload.bk as StoredRekening[]) : [];
    db.rs = restoredRs;
    db.mb = Array.isArray(payload.mb) ? (payload.mb as StoredAnggota[]) : [];
    db.py = Array.isArray(payload.py) ? (payload.py as StoredSetoran[]) : [];
    db.mt = Array.isArray(payload.mt) ? (payload.mt as StoredMutasi[]) : [];

    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  app.post('/api/backup/reset', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const keepAdminHash = db.adminPinHash;
    db = createEmptyDb();
    db.adminPinHash = keepAdminHash;
    await persistDb();
    res.json(sanitizeStateForUser(req.auth!));
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*splat', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
