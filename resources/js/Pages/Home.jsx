import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpen, Box, Eye, Keyboard, LayoutDashboard, MessageSquareWarning, PenLine, Search, ShieldCheck, TrendingUp, Users } from 'lucide-react';
import AppLayout from '../Layouts/AppLayout';
import BookCard from '../Components/BookCard';

function Section({ title, books }) {
    if (!books?.length) return null;
    return (
        <section className="mx-auto max-w-7xl px-4 py-8">
            <h2 className="mb-4 text-2xl font-extrabold">{title}</h2>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                {books.map((book) => <BookCard key={book.id} book={book} />)}
            </div>
        </section>
    );
}

function AdminDashboard({ stats, adminPanelUrl, userName }) {
    const cards = [
        { label: 'Koleksi Terbit', value: stats.books, icon: BookOpen },
        { label: 'Pengguna', value: stats.users, icon: Users },
        { label: 'Penulis', value: stats.authors, icon: PenLine },
        { label: 'Total Dilihat', value: stats.readers, icon: Eye },
    ];

    return (
        <AppLayout>
            <Head title="Dasbor Admin" />
            <section className="mx-auto max-w-7xl px-4 py-10 sm:py-14">
                <div className="overflow-hidden rounded-[2rem] bg-black text-white shadow-2xl shadow-red-950/20">
                    <div className="border-b border-red-900/70 px-6 py-8 sm:px-10">
                        <span className="inline-flex items-center gap-2 rounded-full bg-primary px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.18em] text-white">
                            <ShieldCheck size={14} /> Mode Admin
                        </span>
                        <h1 className="mt-5 text-3xl font-extrabold sm:text-5xl">Dasbor Admin</h1>
                        <p className="mt-3 max-w-2xl text-sm leading-6 text-gray-300 sm:text-base">
                            Selamat datang, {userName}. Akun ini khusus untuk pengelolaan Ruang Membaca dan terpisah dari akun pembaca.
                        </p>
                    </div>

                    <div className="grid gap-4 px-6 py-6 sm:grid-cols-2 sm:px-10 lg:grid-cols-4">
                        {cards.map(({ label, value, icon: Icon }) => (
                            <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.06] p-5">
                                <Icon className="text-red-400" size={24} />
                                <p className="mt-4 text-3xl font-extrabold">{Number(value || 0).toLocaleString('id-ID')}</p>
                                <p className="mt-1 text-sm text-gray-400">{label}</p>
                            </div>
                        ))}
                    </div>

                    <div className="grid gap-4 px-6 pb-8 sm:px-10 md:grid-cols-2">
                        {adminPanelUrl && (
                            <a href={adminPanelUrl} className="group rounded-2xl bg-primary p-6 text-white transition hover:bg-primary-dark">
                                <LayoutDashboard size={30} />
                                <span className="mt-4 block text-xl font-extrabold">Buka Panel Admin</span>
                                <span className="mt-1 block text-sm text-red-100">Kelola koleksi, kategori, penulis, dan pengguna.</span>
                            </a>
                        )}
                        <Link href={route('admin.moderation')} className="group rounded-2xl border border-red-900 bg-red-950/40 p-6 text-white transition hover:border-primary hover:bg-red-950/70">
                            <MessageSquareWarning className="text-red-400" size={30} />
                            <span className="mt-4 block text-xl font-extrabold">Moderasi</span>
                            <span className="mt-1 block text-sm text-gray-300">Tinjau komentar dan ulasan pembaca.</span>
                        </Link>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 border-t border-white/10 px-6 py-5 text-sm text-gray-300 sm:px-10">
                        <Keyboard className="text-red-400" size={20} />
                        <span>Shortcut panel admin:</span>
                        <kbd className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 font-sans font-bold text-white">Alt</kbd>
                        <span>+</span>
                        <kbd className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 font-sans font-bold text-white">M</kbd>
                    </div>
                </div>
            </section>
        </AppLayout>
    );
}

export default function Home({ latestBooks, latestArticles, latestZines, popularBooks, featuredBooks, recommendations, stats }) {
    const { auth, adminPanelUrl } = usePage().props;
    const [search, setSearch] = useState('');
    const submit = (e) => {
        e.preventDefault();
        router.get(route('catalog.index'), { search }, { preserveState: false });
    };

    if (auth.user?.role === 'admin') {
        return <AdminDashboard stats={stats} adminPanelUrl={adminPanelUrl} userName={auth.user.name} />;
    }

    return (
        <AppLayout>
            <Head title="Beranda" />
            <section className="bg-gradient-to-b from-soft to-white dark:from-ink-surface dark:to-ink-bg">
                <div className="mx-auto max-w-7xl px-4 py-16 text-center">
                    <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="text-4xl font-extrabold md:text-6xl">
                        Baca Buku Favoritmu, <span className="text-primary">Kapan Saja.</span>
                    </motion.h1>
                    <p className="mx-auto mt-4 max-w-2xl text-muted dark:text-darkmuted">Ruang Membaca adalah perpustakaan digital modern dengan reader online, bookmark, catatan pribadi, dan diskusi pembaca.</p>
                    <form onSubmit={submit} className="mx-auto mt-8 flex max-w-xl gap-2">
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={18} />
                            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari judul atau penulis..." className="input !pl-10" />
                        </div>
                        <button className="btn-primary">Cari</button>
                    </form>
                    <div className="mx-auto mt-10 grid max-w-2xl grid-cols-3 gap-4 text-center">
                        <div><BookOpen className="mx-auto text-primary" /><p className="mt-1 text-2xl font-extrabold">{stats.books}</p><p className="text-sm text-muted dark:text-darkmuted">Buku</p></div>
                        <div><Users className="mx-auto text-primary" /><p className="mt-1 text-2xl font-extrabold">{stats.users}</p><p className="text-sm text-muted dark:text-darkmuted">Pengguna</p></div>
                        <div><TrendingUp className="mx-auto text-primary" /><p className="mt-1 text-2xl font-extrabold">{stats.readers}</p><p className="text-sm text-muted dark:text-darkmuted">Total Dilihat</p></div>
                    </div>
                </div>
            </section>

            <Section title="Buku Pilihan" books={featuredBooks} />
            <Section title="Buku Terbaru" books={latestBooks} />
            <Section title="Artikel Terbaru" books={latestArticles} />
            <Section title="Zine Terbaru" books={latestZines} />
            <Section title="Buku Terpopuler" books={popularBooks} />
            <Section title="Rekomendasi Untukmu" books={recommendations} />

            {auth.user?.role !== 'admin' && (
                <section className="mx-auto max-w-7xl px-4 py-10 pb-14">
                    <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-black via-ink-bg to-primary-dark px-6 py-8 text-white shadow-2xl shadow-red-950/20 sm:px-10 sm:py-12">
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0"
                            style={{
                                backgroundImage: 'radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)',
                                backgroundSize: '20px 20px',
                            }}
                        />
                        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-primary/30 blur-3xl" />
                        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                            <div className="max-w-2xl">
                                <span className="inline-flex items-center gap-2 rounded-full bg-primary px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.18em] text-white">
                                    <Box size={14} /> Ruang 3D
                                </span>
                                <h2 className="mt-4 text-2xl font-extrabold leading-tight sm:text-3xl md:text-4xl">
                                    Ingin merasakan suasana perpustakaan sungguhan?
                                </h2>
                                <p className="mt-3 text-sm leading-relaxed text-gray-300 sm:text-base">
                                    Duduk, buka buku, dan baca halaman demi halaman di Ruang 3D.
                                </p>
                            </div>
                            <div className="flex shrink-0 items-center">
                                <Link
                                    href={route('museum.index')}
                                    className="btn-primary w-full justify-center whitespace-nowrap px-6 py-3.5 text-base shadow-lg shadow-red-950/40 sm:w-auto"
                                >
                                    Masuk Ruang 3D <ArrowRight size={18} />
                                </Link>
                            </div>
                        </div>
                    </div>
                </section>
            )}
        </AppLayout>
    );
}
