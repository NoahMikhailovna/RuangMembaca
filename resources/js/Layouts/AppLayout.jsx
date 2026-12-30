import { Link, router, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUp, Bell, BookOpen, CheckCheck, Menu, X } from 'lucide-react';
import DarkModeToggle from '../Components/DarkModeToggle';

export default function AppLayout({ children }) {
    const { auth, unreadNotifications, recentNotifications, flash } = usePage().props;
    // Akun admin terpisah untuk pengelolaan: menu fitur pengguna
    // (favorit, wishlist, bookmark, riwayat, jadi penulis, dll.)
    // tidak ditampilkan untuk admin.
    const isAdmin = auth.user?.role === 'admin';
    const isUser = !!auth.user && !isAdmin;
    const [open, setOpen] = useState(false);
    // Panel dropdown notifikasi: dirender lewat portal (fixed) supaya
    // tidak terpotong overflow-hidden pada klaster navbar — termasuk
    // saat navbar menyusut jadi gelembung mini (lonceng digantikan
    // titik merah yang juga membuka panel ini).
    const [notifOpen, setNotifOpen] = useState(false);
    const [notifPos, setNotifPos] = useState({ top: 76, right: 16 });
    const bellRef = useRef(null);
    const dotRef = useRef(null);
    const notifPanelRef = useRef(null);

    const openNotifFrom = (el) => {
        if (notifOpen) {
            setNotifOpen(false);
            return;
        }
        if (el) {
            const r = el.getBoundingClientRect();
            const width = Math.min(360, window.innerWidth - 24);
            const right = Math.max(12, Math.min(window.innerWidth - r.right, window.innerWidth - width - 12));
            setNotifPos({ top: Math.round(r.bottom + 10), right: Math.round(right) });
        }
        setNotifOpen(true);
    };

    useEffect(() => {
        if (!notifOpen) return undefined;
        const onDown = (e) => {
            if (notifPanelRef.current && notifPanelRef.current.contains(e.target)) return;
            if (bellRef.current && bellRef.current.contains(e.target)) return;
            if (dotRef.current && dotRef.current.contains(e.target)) return;
            setNotifOpen(false);
        };
        const onKey = (e) => { if (e.key === 'Escape') setNotifOpen(false); };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [notifOpen]);

    const openNotification = (n) => {
        setNotifOpen(false);
        router.post(route('notifications.read', n.id), {}, { preserveScroll: true });
    };
    const markAllRead = () => {
        router.post(route('notifications.readAll'), {}, {
            preserveScroll: true,
            onSuccess: () => setNotifOpen(false),
        });
    };
    const [showTop, setShowTop] = useState(false);
    const [mini, setMini] = useState(false);
    const [holdFull, setHoldFull] = useState(false);
    const [toast, setToast] = useState(null);
    const lastYRef = useRef(0);
    const downAccumRef = useRef(0);

    useEffect(() => {
        lastYRef.current = window.scrollY;
        const onScroll = () => {
            const y = window.scrollY;
            setShowTop(y > 400);
            const dy = y - lastYRef.current;
            if (y < 40) {
                // Di dekat puncak halaman: navbar selalu tampil penuh.
                setMini(false);
                setHoldFull(false);
                downAccumRef.current = 0;
            } else if (dy > 0) {
                downAccumRef.current += dy;
                // Scroll jelas ke bawah melewati ambang: menyusut jadi logo saja.
                // Ini juga melepas status "tahan penuh" dari klik logo.
                if (y > 120 && downAccumRef.current > 10) {
                    setMini(true);
                    setHoldFull(false);
                    setOpen(false);
                    downAccumRef.current = 0;
                }
            } else if (dy < 0) {
                // Scroll ke atas TIDAK otomatis mengembangkan navbar;
                // mengembangkan hanya lewat klik logo. Akumulator turun direset.
                downAccumRef.current = 0;
            }
            lastYRef.current = y;
        };
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    // Navbar menyusut jadi mini → panel notifikasi ikut tertutup
    // (jangkarnya berubah); titik merah di gelembung mini bisa
    // membukanya lagi.
    useEffect(() => { if (mini) setNotifOpen(false); }, [mini]);

    const expandFromMini = () => {
        downAccumRef.current = 0;
        setMini(false);
        setHoldFull(true);
    };

    const collapseToMini = () => {
        downAccumRef.current = 0;
        setHoldFull(false);
        setMini(true);
        setOpen(false);
    };

    useEffect(() => {
        if (flash?.success) {
            setToast(flash.success);
            const t = setTimeout(() => setToast(null), 3000);
            return () => clearTimeout(t);
        }
    }, [flash]);

    const nav = isAdmin
        ? [['Beranda', 'home']]
        : [
            ['Beranda', 'home'],
            ['Katalog', 'catalog.index'],
            ['Ruang 3D', 'museum.index'],
        ];

    const logoClass = 'flex shrink-0 items-center gap-2 font-extrabold text-lg transition-all duration-300 sm:text-xl';
    const logoInner = (
        <>
            <span className="rounded-lg bg-primary p-1.5 text-white"><BookOpen size={20} /></span>
            Ruang<span className="text-primary">Membaca</span>
        </>
    );

    return (
        <div className={`min-h-screen pt-3 transition-colors sm:pt-4 ${isAdmin ? 'bg-neutral-100 text-black dark:bg-black dark:text-white' : 'bg-white text-black dark:bg-ink-bg dark:text-white'}`}>
            <header className="sticky top-3 z-40 px-3 sm:top-4 sm:px-4">
                <div className={`relative mx-auto border shadow-lg backdrop-blur-xl transition-all duration-500 ease-in-out ${isAdmin ? 'border-red-900/80 bg-black/95 text-white shadow-red-950/30' : 'border-line/70 bg-white/80 shadow-black/5 dark:border-ink-border/70 dark:bg-ink-bg/80'} ${open && !mini ? 'rounded-[1.75rem]' : 'rounded-full'} ${mini ? 'max-w-[15rem] shadow-xl shadow-black/10 dark:shadow-black/40' : 'max-w-7xl'}`}>
                {isAdmin && (
                    <span className="absolute -top-2.5 left-6 z-10 rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-white shadow-md shadow-red-950/40">
                        Mode Admin
                    </span>
                )}
                <div className={`flex items-center transition-all duration-500 ease-in-out ${mini ? 'justify-center gap-0 px-3 py-2' : 'justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-5'}`}>
                    {mini ? (
                        <button type="button" onClick={expandFromMini} title="Buka menu navigasi" aria-label="Buka menu navigasi" aria-expanded="false" className={`${logoClass} cursor-pointer hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary`}>
                            {logoInner}
                        </button>
                    ) : holdFull ? (
                        <button type="button" onClick={collapseToMini} title="Ciutkan navigasi" aria-label="Ciutkan navigasi" aria-expanded="true" className={`${logoClass} cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary`}>
                            {logoInner}
                        </button>
                    ) : (
                        <Link href={auth.user ? route('home') : route('landing')} className={logoClass}>
                            {logoInner}
                        </Link>
                    )}
                    <nav className={`hidden items-center gap-4 overflow-hidden text-[15px] transition-all duration-300 md:flex ${mini ? 'pointer-events-none max-w-0 opacity-0' : 'max-w-[80rem] opacity-100'}`}>
                        {nav.map(([label, name]) => (
                            <Link key={name} href={route(name)} className="font-medium transition hover:text-primary">{label}</Link>
                        ))}
                        {isUser && (
                            <>
                                <Link href={route('favorites.index')} className="font-medium transition hover:text-primary">Favorit</Link>
                                <Link href={route('wishlist.index')} className="font-medium transition hover:text-primary">Wishlist</Link>
                                <Link href={route('bookmarks.index')} className="font-medium transition hover:text-primary">Bookmark</Link>
                                <Link href={route('history.index')} className="font-medium transition hover:text-primary">Riwayat</Link>
                                {auth.user.is_author ? (
                                    <>
                                        <Link href={route('author.upload')} className="font-medium transition hover:text-primary">Upload Karya</Link>
                                        <Link href={route('author.works')} className="font-medium transition hover:text-primary">Karya Saya</Link>
                                    </>
                                ) : (
                                    <Link href={route('author.apply')} className="font-medium transition hover:text-primary">Jadi Penulis</Link>
                                )}
                                <Link href={route('payments.index')} className="font-medium transition hover:text-primary">Pembayaran</Link>
                            </>
                        )}
                        {isAdmin && <Link href={route('admin.moderation')} className="font-bold text-red-400 transition hover:text-red-300">Moderasi</Link>}
                    </nav>
                    <div className={`flex items-center gap-1 overflow-hidden transition-all duration-300 ${mini ? 'pointer-events-none max-w-0 opacity-0' : 'max-w-[80rem] opacity-100'}`}>
                        {!isAdmin && <DarkModeToggle />}
                        {auth.user ? (
                            <>
                                <button ref={bellRef} type="button" onClick={() => openNotifFrom(bellRef.current)} className="relative rounded-full p-2 transition hover:text-primary" aria-label="Notifikasi" aria-expanded={notifOpen}>
                                    <Bell size={20} />
                                    {unreadNotifications > 0 && <span className="absolute right-0 top-0 rounded-full bg-primary px-1 text-[10px] font-bold text-white">{unreadNotifications}</span>}
                                </button>
                                <Link href={route('profile.edit')} className="shrink-0" aria-label="Profil saya">
                                    {auth.user.avatar ? <img src={auth.user.avatar.startsWith('http') ? auth.user.avatar : `/storage/${auth.user.avatar}`} alt={auth.user.name} className="h-9 w-9 rounded-full object-cover" /> : <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-extrabold uppercase text-white">{auth.user.name.charAt(0)}</span>}
                                </Link>
                                <Link href={route('profile.edit')} className="hidden max-w-[10rem] truncate font-semibold transition hover:text-primary sm:block">{auth.user.name}</Link>
                                <Link href={route('logout')} method="post" as="button" className={`${isAdmin ? 'inline-flex items-center justify-center rounded-xl border border-red-800 bg-red-950/60 px-3 py-1.5 text-sm font-semibold text-red-100 transition hover:border-primary hover:bg-primary hover:text-white active:scale-95' : 'btn-secondary !px-3 !py-1.5 text-sm'} max-sm:hidden`}>Keluar</Link>
                            </>
                        ) : (
                            <>
                                <Link href={route('login')} className="btn-secondary !px-3 !py-1.5 text-sm">Masuk</Link>
                                <Link href={route('register')} className="btn-primary !px-3 !py-1.5 text-sm">Daftar</Link>
                            </>
                        )}
                        <button className="p-2 md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X size={22} /> : <Menu size={22} />}</button>
                    </div>
                </div>
                {open && !mini && (
                    <nav className={`border-t px-5 py-3 md:hidden ${isAdmin ? 'border-red-900/70' : 'border-line/60 dark:border-ink-border/60'}`}>
                        {nav.map(([label, name]) => (
                            <Link key={name} href={route(name)} className="block py-2 font-medium" onClick={() => setOpen(false)}>{label}</Link>
                        ))}
                        {isAdmin && <Link href={route('admin.moderation')} className="block py-2 font-bold text-red-400">Moderasi</Link>}
                        {isUser && <Link href={route('bookmarks.index')} className="block py-2 font-medium">Bookmark</Link>}
                        {isUser && <Link href={route('notes.index')} className="block py-2 font-medium">Catatan</Link>}
                        {isUser && <Link href={route('favorites.index')} className="block py-2 font-medium">Favorit</Link>}
                        {isUser && <Link href={route('wishlist.index')} className="block py-2 font-medium">Wishlist</Link>}
                        {isUser && <Link href={route('history.index')} className="block py-2 font-medium">Riwayat</Link>}
                        {isUser && auth.user.is_author && <Link href={route('author.upload')} className="block py-2 font-medium">Upload Karya</Link>}
                        {isUser && auth.user.is_author && <Link href={route('author.works')} className="block py-2 font-medium">Karya Saya</Link>}
                        {isUser && !auth.user.is_author && <Link href={route('author.apply')} className="block py-2 font-medium">Jadi Penulis</Link>}
                        {isUser && <Link href={route('payments.index')} className="block py-2 font-medium">Pembayaran</Link>}
                        {auth.user && <Link href={route('profile.edit')} className="block py-2 font-medium">{isAdmin ? 'Profil Admin' : 'Profil'}</Link>}
                        {auth.user && <Link href={route('logout')} method="post" as="button" className="block py-2 text-left font-semibold text-primary" onClick={() => setOpen(false)}>Keluar</Link>}
                        {!auth.user && <Link href={route('login')} className="block py-2 font-medium">Masuk</Link>}
                        {!auth.user && <Link href={route('register')} className="block py-2 font-medium">Daftar</Link>}
                    </nav>
                )}
                {mini && unreadNotifications > 0 && (
                    <button ref={dotRef} type="button" onClick={() => openNotifFrom(dotRef.current)} className="absolute -top-1 right-4 h-3 w-3 rounded-full bg-primary ring-2 ring-white transition hover:scale-125 dark:ring-ink-bg" aria-label="Ada notifikasi belum dibaca — buka panel notifikasi" />
                )}
                </div>
            </header>

            <main>{children}</main>

            <footer className="mt-16 bg-black text-white">
                <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 md:grid-cols-3">
                    <div>
                        <p className="text-lg font-extrabold">Ruang<span className="text-primary">Membaca</span></p>
                        <p className="mt-2 text-sm text-gray-400">{isAdmin ? 'Mode pengelolaan Ruang Membaca. Akun admin terpisah dari akun pembaca.' : 'Perpustakaan digital modern: baca online, simpan favorit, dan diskusi seputar buku.'}</p>
                        {isAdmin && <span className="mt-3 inline-flex rounded-full bg-primary px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-white">Mode Admin</span>}
                    </div>
                    <div>
                        <p className="font-bold">{isAdmin ? 'Pengelolaan' : 'Jelajahi'}</p>
                        {isAdmin ? (
                            <>
                                <Link href={route('home')} className="mt-2 block text-sm text-gray-400 transition hover:text-primary">Dasbor Admin</Link>
                                <Link href={route('admin.moderation')} className="mt-1 block text-sm font-semibold text-red-400 transition hover:text-red-300">Moderasi</Link>
                            </>
                        ) : (
                            <>
                                <Link href={route('catalog.index')} className="mt-2 block text-sm text-gray-400 transition hover:text-primary">Katalog Buku</Link>
                                <Link href={route('favorites.index')} className="mt-1 block text-sm text-gray-400 transition hover:text-primary">Favorit</Link>
                                <Link href={route('wishlist.index')} className="mt-1 block text-sm text-gray-400 transition hover:text-primary">Wishlist</Link>
                            </>
                        )}
                    </div>
                    <div>
                        <p className="font-bold">Akun</p>
                        <Link href={route('profile.edit')} className="mt-2 block text-sm text-gray-400 transition hover:text-primary">{isAdmin ? 'Profil Admin' : 'Profil'}</Link>
                        <Link href={route('notifications.index')} className="mt-1 block text-sm text-gray-400 transition hover:text-primary">Notifikasi</Link>
                        {!isAdmin && <Link href={route('history.index')} className="mt-1 block text-sm text-gray-400 transition hover:text-primary">Riwayat Bacaan</Link>}
                        {!isAdmin && <Link href={route('notes.index')} className="mt-1 block text-sm text-gray-400 transition hover:text-primary">Catatan Saya</Link>}
                        {isUser && (auth.user.is_author ? (
                            <>
                                <Link href={route('author.works')} className="mt-1 block text-sm text-gray-400 transition hover:text-primary">Karya Saya</Link>
                                <Link href={route('author.upload')} className="mt-1 block text-sm text-gray-400 transition hover:text-primary">Upload Karya</Link>
                            </>
                        ) : (
                            <Link href={route('author.apply')} className="mt-1 block text-sm text-gray-400 transition hover:text-primary">Jadi Penulis</Link>
                        ))}
                        {isUser && <Link href={route('payments.index')} className="mt-1 block text-sm text-gray-400 transition hover:text-primary">Pembayaran &amp; Donasi</Link>}
                    </div>
                </div>
                <div className="border-t border-white/10 py-4 text-center text-xs text-gray-500">Ruang Membaca - Perpustakaan Digital</div>
            </footer>

            {notifOpen && auth.user && createPortal(
                <div
                    ref={notifPanelRef}
                    className="fixed z-[100] w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-line bg-white text-black shadow-2xl dark:border-ink-border dark:bg-ink-surface dark:text-white"
                    style={{ top: notifPos.top, right: notifPos.right }}
                    role="dialog"
                    aria-label="Panel notifikasi"
                >
                    <div className="flex items-center justify-between border-b border-line/70 px-4 py-3 dark:border-ink-border/70">
                        <p className="font-extrabold">Notifikasi</p>
                        {unreadNotifications > 0 && (
                            <button type="button" onClick={markAllRead} className="flex items-center gap-1 text-xs font-semibold text-primary transition hover:underline">
                                <CheckCheck size={14} /> Tandai semua dibaca
                            </button>
                        )}
                    </div>
                    <div className="max-h-[55vh] overflow-y-auto">
                        {(recentNotifications || []).length === 0 ? (
                            <p className="px-4 py-8 text-center text-sm text-muted dark:text-darkmuted">Tidak ada notifikasi.</p>
                        ) : (
                            (recentNotifications || []).map((n) => (
                                <button key={n.id} type="button" onClick={() => openNotification(n)} className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-soft dark:hover:bg-white/5 ${n.read_at ? 'opacity-70' : ''}`}>
                                    <Bell size={17} className="mt-0.5 shrink-0 text-primary" />
                                    <span className="min-w-0">
                                        <span className="block text-sm font-semibold leading-snug">{n.message}</span>
                                        <span className="mt-0.5 block text-xs text-muted dark:text-darkmuted">{new Date(n.created_at).toLocaleString('id-ID')}</span>
                                    </span>
                                    {!n.read_at && <span className="ml-auto mt-1 shrink-0 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-white">Baru</span>}
                                </button>
                            ))
                        )}
                    </div>
                    <Link href={route('notifications.index')} onClick={() => setNotifOpen(false)} className="block border-t border-line/70 px-4 py-3 text-center text-sm font-semibold text-primary transition hover:bg-soft dark:border-ink-border/70 dark:hover:bg-white/5">
                        Lihat semua notifikasi
                    </Link>
                </div>,
                document.body
            )}

            {showTop && (
                <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="fixed bottom-6 right-6 rounded-full bg-primary p-3 text-white shadow-lg transition hover:bg-primary-dark active:scale-90" aria-label="Kembali ke atas">
                    <ArrowUp size={20} />
                </button>
            )}
            {toast && <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-black px-5 py-3 font-medium text-white shadow-xl dark:bg-white dark:text-black">{toast}</div>}
        </div>
    );
}
