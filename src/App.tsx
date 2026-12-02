import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  ChevronRight,
  DatabaseBackup,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  ShoppingBag,
  Sun,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { CadanganDataView } from './components/CadanganDataView';
import { DashboardView } from './components/DashboardView';
import { MutasiView, SaldoKasView, SetoranView } from './components/KeuanganViews';
import { LoginView } from './components/LoginView';
import { InputPaketView, IsiPaketView } from './components/PaketViews';
import {
  BelanjaBarangView,
  DetailAnggotaBarangView,
  PenyerahanPaketView,
  UangDiambilView,
} from './components/PembelanjaanViews';
import {
  DaftarAnggotaView,
  DataAnggotaView,
  ResellerView,
} from './components/ResellerAnggotaViews';
import { ResellerDashboardView, ResellerGajiView } from './components/ResellerViews';
import { api, ApiError, setAuthToken } from './lib/api';
import type { AppDataState, AuthUser } from './types';

interface NavSubItem {
  id: string;
  label: string;
}

interface NavGroup {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  children?: NavSubItem[];
}

const ADMIN_NAV: NavGroup[] = [
  { id: 'dash', label: 'Dashboard', icon: LayoutDashboard },
  {
    id: 'pkt',
    label: 'Paket',
    icon: Package,
    children: [
      { id: 'pk', label: 'Input Paket' },
      { id: 'br', label: 'Isi Paket' },
    ],
  },
  {
    id: 'rsa',
    label: 'Reseller & Anggota',
    icon: Users,
    children: [
      { id: 'reg', label: 'Pendaftaran Anggota' },
      { id: 'rs', label: 'Reseller' },
      { id: 'mb', label: 'Data Keseluruhan Anggota' },
    ],
  },
  {
    id: 'keu',
    label: 'Data Keuangan',
    icon: Wallet,
    children: [
      { id: 'bk', label: 'Saldo Kas Keseluruhan' },
      { id: 'py', label: 'Setoran Reseller' },
      { id: 'mt', label: 'Mutasi Cash ke Bank' },
    ],
  },
  {
    id: 'bel',
    label: 'Pembelanjaan & Pembagian',
    icon: ShoppingBag,
    children: [
      { id: 'bel', label: 'Barang yang Harus Dibelanjakan' },
      { id: 'uang', label: 'Uang yang Harus Diambil' },
      { id: 'det2', label: 'Detail Barang & Uang per Anggota' },
      { id: 'pb', label: 'Penyerahan Paket' },
    ],
  },
  { id: 'data', label: 'Cadangan Data', icon: DatabaseBackup },
];

const RESELLER_NAV: NavGroup[] = [
  { id: 'rd', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'reg', label: 'Input Anggota', icon: Users },
  { id: 'py', label: 'Setoran Harian', icon: Banknote },
  { id: 'gaji', label: 'Gaji Saya', icon: Wallet },
];

const EMPTY_STATE: AppDataState = {
  pk: [],
  br: [],
  bk: [],
  rs: [],
  mb: [],
  py: [],
  mt: [],
  version: 0,
};

export default function App() {
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  const [authReady, setAuthReady] = useState(false);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [adminManagedByEnv, setAdminManagedByEnv] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [state, setState] = useState<AppDataState>(EMPTY_STATE);
  const [loadingState, setLoadingState] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [activeGroup, setActiveGroup] = useState<string>('dash');
  const [activeSub, setActiveSub] = useState<string>('dash');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  const checkAuthStatus = useCallback(async () => {
    try {
      const status = await api.getAuthStatus();
      setNeedsAdminSetup(status.needsAdminSetup);
      setAdminManagedByEnv(status.adminManagedByEnv);
    } catch {
      // keep defaults
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    checkAuthStatus();
  }, [checkAuthStatus]);

  const handleLogout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setState(EMPTY_STATE);
    setMobileMenuOpen(false);
    checkAuthStatus();
  }, [checkAuthStatus]);

  const fetchState = useCallback(async () => {
    if (!user) return;
    try {
      const data = await api.getState();
      setState(data);
      setSyncError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleLogout();
      } else {
        setSyncError('Gagal menyinkronkan data terbaru dengan server.');
      }
    }
  }, [user, handleLogout]);

  const handleAuthSuccess = async (token: string, loggedUser: AuthUser) => {
    setAuthToken(token);
    setUser(loggedUser);
    setNeedsAdminSetup(false);
    if (loggedUser.role === 'admin') {
      setActiveGroup('dash');
      setActiveSub('dash');
    } else {
      setActiveGroup('rd');
      setActiveSub('rd');
    }
    setLoadingState(true);
    try {
      const data = await api.getState();
      setState(data);
      setSyncError(null);
    } catch {
      setSyncError('Gagal memuat data awal dari server.');
    } finally {
      setLoadingState(false);
    }
  };

  // Multi-device background sync polling
  useEffect(() => {
    if (!user) return;
    const timer = window.setInterval(async () => {
      if (document.hidden) return;
      const activeEl = document.activeElement;
      if (activeEl && /INPUT|SELECT|TEXTAREA/.test(activeEl.tagName)) return;
      try {
        const { version } = await api.getStateVersion();
        if (version !== state.version) {
          await fetchState();
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          handleLogout();
        }
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [user, state.version, fetchState, handleLogout]);

  const navItems = user?.role === 'admin' ? ADMIN_NAV : RESELLER_NAV;

  const breadcrumb = useMemo(() => {
    const group = navItems.find((g) => g.id === activeGroup);
    if (!group) return [user?.role === 'admin' ? 'Admin Utama' : user?.name || 'Reseller'];
    const sub = group.children?.find((c) => c.id === activeSub);
    return sub
      ? [user?.role === 'admin' ? 'Admin Utama' : user?.name || 'Reseller', group.label, sub.label]
      : [user?.role === 'admin' ? 'Admin Utama' : user?.name || 'Reseller', group.label];
  }, [navItems, activeGroup, activeSub, user]);

  const selectGroup = (group: NavGroup) => {
    setActiveGroup(group.id);
    if (group.children && group.children.length > 0) {
      const keepsCurrent = group.children.some((c) => c.id === activeSub);
      if (!keepsCurrent) {
        setActiveSub(group.children[0].id);
      }
    } else {
      setActiveSub(group.id);
      setMobileMenuOpen(false);
    }
  };

  const selectSub = (groupId: string, subId: string) => {
    setActiveGroup(groupId);
    setActiveSub(subId);
    setMobileMenuOpen(false);
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="space-y-3 text-center">
          <div className="mx-auto h-6 w-48 animate-pulse rounded-md bg-slate-200 dark:bg-slate-800" />
          <p className="text-xs text-slate-500 dark:text-slate-400">Memuat aplikasi...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        needsAdminSetup={needsAdminSetup}
        adminManagedByEnv={adminManagedByEnv}
        dark={dark}
        onToggleDark={() => setDark((d) => !d)}
        onSuccess={handleAuthSuccess}
      />
    );
  }

  const renderContent = () => {
    if (loadingState) {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              />
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
        </div>
      );
    }

    if (user.role === 'admin') {
      switch (activeSub) {
        case 'dash':
          return <DashboardView state={state} />;
        case 'pk':
          return <InputPaketView state={state} onStateChange={setState} />;
        case 'br':
          return <IsiPaketView state={state} onStateChange={setState} />;
        case 'reg':
          return <DaftarAnggotaView state={state} user={user} onStateChange={setState} />;
        case 'rs':
          return <ResellerView state={state} onStateChange={setState} />;
        case 'mb':
          return <DataAnggotaView state={state} onStateChange={setState} />;
        case 'bk':
          return <SaldoKasView state={state} onStateChange={setState} />;
        case 'py':
          return <SetoranView state={state} user={user} onStateChange={setState} />;
        case 'mt':
          return <MutasiView state={state} onStateChange={setState} />;
        case 'bel':
          return <BelanjaBarangView state={state} />;
        case 'uang':
          return <UangDiambilView state={state} />;
        case 'det2':
          return <DetailAnggotaBarangView state={state} />;
        case 'pb':
          return <PenyerahanPaketView state={state} onStateChange={setState} />;
        case 'data':
          return <CadanganDataView state={state} onStateChange={setState} />;
        default:
          return <DashboardView state={state} />;
      }
    }

    switch (activeSub) {
      case 'rd':
        return <ResellerDashboardView state={state} user={user} />;
      case 'reg':
        return <DaftarAnggotaView state={state} user={user} onStateChange={setState} />;
      case 'py':
        return <SetoranView state={state} user={user} onStateChange={setState} />;
      case 'gaji':
        return <ResellerGajiView state={state} user={user} />;
      default:
        return <ResellerDashboardView state={state} user={user} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Buka menu navigasi"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>

          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
            {breadcrumb.map((part, idx) => (
              <React.Fragment key={part + idx}>
                {idx > 0 && (
                  <ChevronRight
                    className="h-3.5 w-3.5 shrink-0 text-slate-400"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={
                    idx === breadcrumb.length - 1
                      ? 'truncate font-semibold text-slate-900 dark:text-slate-100'
                      : 'hidden truncate text-slate-500 sm:inline dark:text-slate-400'
                  }
                >
                  {part}
                </span>
              </React.Fragment>
            ))}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            aria-label={dark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1440px]">
        {/* Mobile drawer backdrop */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed top-14 bottom-0 left-0 z-40 w-[264px] shrink-0 overflow-y-auto border-r border-slate-200 bg-white p-3 transition-transform duration-150 lg:sticky lg:top-14 lg:block lg:h-[calc(100vh-3.5rem)] lg:translate-x-0 dark:border-slate-800 dark:bg-slate-900 ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="mb-4 px-3 pt-1">
            <p className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Paket Tahunan
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {user.role === 'admin' ? 'Admin Utama' : `Reseller · ${user.name}`}
            </p>
          </div>

          <nav aria-label="Menu utama" className="space-y-1">
            {navItems.map((group) => {
              const Icon = group.icon;
              const isGroupActive = activeGroup === group.id;
              return (
                <div key={group.id}>
                  <button
                    type="button"
                    onClick={() => selectGroup(group)}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                      isGroupActive
                        ? 'bg-teal-50 font-semibold text-teal-800 dark:bg-teal-950/50 dark:text-teal-300'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{group.label}</span>
                  </button>

                  {isGroupActive && group.children && (
                    <div className="mt-1 ml-4 space-y-0.5 border-l border-slate-200 pl-3 dark:border-slate-800">
                      {group.children.map((sub) => {
                        const isSubActive = activeSub === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => selectSub(group.id, sub.id)}
                            className={`block w-full rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                              isSubActive
                                ? 'font-semibold text-teal-700 dark:text-teal-400'
                                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                            }`}
                          >
                            {sub.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </aside>

        {/* Main Viewport */}
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          {syncError && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
              {syncError}
            </div>
          )}
          {renderContent()}
        </main>
      </div>
    </div>
  );
}
