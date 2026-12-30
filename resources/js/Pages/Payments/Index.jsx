import { Head, Link, router } from '@inertiajs/react';
import { CheckCircle2, Clock, Copy, Heart, PenLine } from 'lucide-react';
import { useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';

const rupiah = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID');

const statusLabel = {
    pending: 'Menunggu pembayaran',
    awaiting_verification: 'Menunggu verifikasi admin',
    paid: 'Lunas',
    failed: 'Gagal/ditolak',
    expired: 'Kedaluwarsa',
};

export default function Index({ isAuthor, authorPrice, pendingPayment, payments, saweriaUrl, simulation, userEmail }) {
    const [copied, setCopied] = useState('');

    const copy = async (text, key) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(key);
            setTimeout(() => setCopied(''), 2000);
        } catch {
            setCopied('');
        }
    };

    const exampleMessage = pendingPayment
        ? `Halo, ini pembayaran aktivasi Penulis RuangMembaca. Kode: ${pendingPayment.order_id} Email: ${userEmail}`
        : '';

    return (
        <AppLayout>
            <Head title="Pembayaran" />
            <div className="mx-auto max-w-3xl px-4 py-10">
                <h1 className="text-3xl font-extrabold">Pembayaran &amp; Donasi</h1>
                <p className="mt-2 text-muted dark:text-darkmuted">
                    Pembaca tetap gratis. Aktivasi Penulis sekali bayar {rupiah(authorPrice)}, upload karya sepuasnya.
                    Pembayaran dan donasi diproses lewat Saweria.
                </p>

                {simulation && (
                    <div className="card mt-6 border-amber-300 p-5 dark:border-amber-800">
                        <p className="font-bold text-amber-600 dark:text-amber-400">Mode Simulasi</p>
                        <p className="mt-1 text-sm text-muted dark:text-darkmuted">
                            Akun Saweria belum dikonfigurasi (SAWERIA_USERNAME masih kosong), jadi pembayaran di halaman ini
                            masih simulasi untuk demo. Tombol simulasi akan hilang begitu username Saweria diisi.
                        </p>
                    </div>
                )}

                <section className="card mt-6 p-6">
                    <h2 className="flex items-center gap-2 text-xl font-extrabold">
                        <PenLine className="text-primary" /> Jadi Penulis — {rupiah(authorPrice)}
                    </h2>

                    {isAuthor ? (
                        <div className="mt-4">
                            <p className="flex items-center gap-2 font-semibold text-green-600">
                                <CheckCircle2 size={20} /> Akunmu sudah berstatus Penulis.
                            </p>
                            <div className="mt-4 flex flex-wrap gap-2">
                                <Link href={route('author.upload')} className="btn-primary">Upload Karya</Link>
                                <Link href={route('author.works')} className="btn-secondary">Karya Saya</Link>
                            </div>
                        </div>
                    ) : !pendingPayment ? (
                        <div className="mt-4">
                            <p className="text-sm text-muted dark:text-darkmuted">
                                Klik tombol di bawah untuk membuat kode pembayaran unik. Kode itu wajib ditulis di pesan
                                donasi Saweria supaya pembayaranmu terverifikasi otomatis.
                            </p>
                            <button
                                type="button"
                                className="btn-primary mt-4"
                                onClick={() => router.post(route('payments.author.store'))}
                            >
                                Jadi Penulis — {rupiah(authorPrice)}
                            </button>
                            <p className="mt-3 text-sm text-muted dark:text-darkmuted">
                                Alternatif: <Link href={route('author.apply')} className="font-semibold text-primary">ajukan diri sebagai penulis</Link> untuk direview admin.
                            </p>
                        </div>
                    ) : (
                        <div className="mt-4 space-y-4">
                            <div className="rounded-2xl bg-primary/5 p-4 dark:bg-white/5">
                                <p className="text-sm font-semibold">Kode unik pembayaranmu</p>
                                <div className="mt-1 flex flex-wrap items-center gap-3">
                                    <span className="text-3xl font-extrabold tracking-wider text-primary">{pendingPayment.order_id}</span>
                                    <button type="button" className="btn-secondary !px-3 !py-1.5 text-sm" onClick={() => copy(pendingPayment.order_id, 'code')}>
                                        <Copy size={15} className="mr-1 inline" />{copied === 'code' ? 'Tersalin!' : 'Salin kode'}
                                    </button>
                                </div>
                                <p className="mt-2 flex items-center gap-1.5 text-sm text-muted dark:text-darkmuted">
                                    <Clock size={15} /> Status: {statusLabel[pendingPayment.status] || pendingPayment.status}
                                </p>
                            </div>

                            <ol className="list-decimal space-y-2 pl-5 text-sm">
                                <li>Buka halaman Saweria RuangMembaca lewat tombol di bawah.</li>
                                <li>Donasi <strong>tepat {rupiah(authorPrice)}</strong> (boleh lebih, tidak boleh kurang).</li>
                                <li>
                                    Di pesan donasi, <strong>wajib tulis kode {pendingPayment.order_id}</strong>. Contoh pesan siap salin:
                                    <span className="mt-2 flex flex-wrap items-center gap-2">
                                        <code className="rounded-lg bg-black/5 px-3 py-2 text-xs dark:bg-white/10">{exampleMessage}</code>
                                        <button type="button" className="btn-secondary !px-3 !py-1.5 text-sm" onClick={() => copy(exampleMessage, 'msg')}>
                                            <Copy size={15} className="mr-1 inline" />{copied === 'msg' ? 'Tersalin!' : 'Salin pesan'}
                                        </button>
                                    </span>
                                </li>
                                <li>Setelah donasi masuk, status Penulis aktif otomatis. Kalau belum berubah, klik “Saya sudah bayar” untuk verifikasi manual admin.</li>
                            </ol>

                            <div className="flex flex-wrap gap-2">
                                {saweriaUrl ? (
                                    <a href={saweriaUrl} target="_blank" rel="noreferrer" className="btn-primary">
                                        Bayar {rupiah(authorPrice)} di Saweria
                                    </a>
                                ) : (
                                    <span className="btn-secondary cursor-not-allowed opacity-60">Saweria belum terkonfigurasi</span>
                                )}
                                {pendingPayment.status === 'pending' && (
                                    <button
                                        type="button"
                                        className="btn-secondary"
                                        onClick={() => router.post(route('payments.confirm', pendingPayment.id))}
                                    >
                                        Saya sudah bayar
                                    </button>
                                )}
                                {simulation && (
                                    <button
                                        type="button"
                                        className="btn-secondary"
                                        onClick={() => router.post(route('payments.simulate', pendingPayment.id))}
                                    >
                                        Konfirmasi pembayaran (simulasi)
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </section>

                <section className="card mt-6 p-6">
                    <h2 className="flex items-center gap-2 text-xl font-extrabold">
                        <Heart className="text-primary" /> Donasi
                    </h2>
                    <p className="mt-2 text-sm text-muted dark:text-darkmuted">
                        Dukung RuangMembaca tetap gratis untuk pembaca. Nominal bebas, lewat Saweria.
                    </p>
                    {saweriaUrl ? (
                        <a href={saweriaUrl} target="_blank" rel="noreferrer" className="btn-primary mt-4 inline-block">
                            Donasi lewat Saweria
                        </a>
                    ) : (
                        <p className="mt-4 text-sm font-semibold text-amber-600 dark:text-amber-400">
                            Donasi Saweria belum terkonfigurasi.
                        </p>
                    )}
                </section>

                <section className="card mt-6 p-6">
                    <h2 className="text-xl font-extrabold">Riwayat Transaksi</h2>
                    {payments.length === 0 ? (
                        <p className="mt-3 text-sm text-muted dark:text-darkmuted">Belum ada transaksi.</p>
                    ) : (
                        <ul className="mt-4 divide-y divide-line dark:divide-ink-border">
                            {payments.map((p) => (
                                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                                    <span>
                                        <span className="font-semibold">{p.type === 'penulis' ? 'Aktivasi Penulis' : 'Donasi'}</span>
                                        {p.order_id && <span className="ml-2 text-muted dark:text-darkmuted">{p.order_id}</span>}
                                        <span className="block text-xs text-muted dark:text-darkmuted">
                                            {new Date(p.created_at).toLocaleString('id-ID')}
                                        </span>
                                    </span>
                                    <span className="text-right">
                                        <span className="block font-bold">{rupiah(p.amount)}</span>
                                        <span className={p.status === 'paid' ? 'font-semibold text-green-600' : 'text-muted dark:text-darkmuted'}>
                                            {statusLabel[p.status] || p.status}
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </AppLayout>
    );
}
