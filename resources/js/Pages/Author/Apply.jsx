import { Head, Link, useForm } from '@inertiajs/react';
import { CheckCircle2, Clock, PenLine, XCircle } from 'lucide-react';
import AppLayout from '../../Layouts/AppLayout';

export default function Apply({ application, isAuthor, penName }) {
    const form = useForm({ pen_name: '', bio: '', genres: '', sample_url: '', agreed: false });

    if (isAuthor) {
        return (
            <AppLayout>
                <Head title="Jadi Penulis" />
                <div className="mx-auto max-w-3xl px-4 py-10">
                    <div className="card p-6 text-center">
                        <CheckCircle2 className="mx-auto text-green-600" size={48} />
                        <h1 className="mt-3 text-2xl font-extrabold">Kamu sudah menjadi Penulis</h1>
                        <p className="mt-2 text-muted dark:text-darkmuted">Nama pena kamu: <span className="font-semibold text-black dark:text-white">{penName}</span>. Kamu bisa langsung mengupload karya dan memantau statusnya di Karya Saya.</p>
                        <div className="mt-5 flex flex-wrap justify-center gap-2">
                            <Link href={route('author.upload')} className="btn-primary">Upload Karya</Link>
                            <Link href={route('author.works')} className="btn-secondary">Karya Saya</Link>
                        </div>
                    </div>
                </div>
            </AppLayout>
        );
    }

    return (
        <AppLayout>
            <Head title="Jadi Penulis" />
            <div className="mx-auto max-w-3xl px-4 py-10">
                <h1 className="flex items-center gap-2 text-3xl font-extrabold"><PenLine className="text-primary" /> Jadi Penulis</h1>
                <p className="mt-2 text-muted dark:text-darkmuted">Ajukan dirimu sebagai penulis Ruang Membaca. Setelah disetujui admin, kamu bisa mengupload karya tulismu sendiri untuk diterbitkan di katalog.</p>

                <div className="card mt-6 flex flex-wrap items-center justify-between gap-3 p-5">
                    <div>
                        <p className="font-bold">Aktivasi Penulis Rp25.000</p>
                        <p className="mt-1 text-sm text-muted dark:text-darkmuted">Sekali bayar lewat Saweria, upload karya sepuasnya, status Penulis aktif setelah pembayaran terverifikasi.</p>
                    </div>
                    <Link href={route('payments.index')} className="btn-primary">Ke Pembayaran</Link>
                </div>

                {application?.status === 'pending' && (
                    <div className="card mt-6 flex items-start gap-3 border-amber-300 p-5 dark:border-amber-800">
                        <Clock className="mt-0.5 shrink-0 text-amber-500" />
                        <div>
                            <p className="font-bold">Pengajuanmu sedang menunggu review admin</p>
                            <p className="mt-1 text-sm text-muted dark:text-darkmuted">Nama pena: {application.pen_name} - Genre: {application.genres}. Kamu akan menerima notifikasi setelah pengajuan diproses.</p>
                        </div>
                    </div>
                )}

                {application?.status === 'rejected' && (
                    <div className="card mt-6 flex items-start gap-3 border-red-300 p-5 dark:border-red-900">
                        <XCircle className="mt-0.5 shrink-0 text-red-500" />
                        <div>
                            <p className="font-bold">Pengajuan sebelumnya belum disetujui</p>
                            <p className="mt-1 text-sm text-muted dark:text-darkmuted">Kamu bisa mengajukan lagi dengan mengisi form di bawah ini.</p>
                        </div>
                    </div>
                )}

                {application?.status !== 'pending' && (
                    <form onSubmit={(e) => { e.preventDefault(); form.post(route('author.apply.store')); }} className="card mt-6 grid gap-4 p-6">
                        <div>
                            <label className="mb-1 block text-sm font-semibold">Nama Pena</label>
                            <input value={form.data.pen_name} onChange={(e) => form.setData('pen_name', e.target.value)} className="input" placeholder="Nama yang tampil sebagai penulis" />
                            {form.errors.pen_name && <p className="mt-1 text-sm text-red-600">{form.errors.pen_name}</p>}
                        </div>
                        <div>
                            <label className="mb-1 block text-sm font-semibold">Bio Singkat</label>
                            <textarea value={form.data.bio} onChange={(e) => form.setData('bio', e.target.value)} className="input" rows={3} placeholder="Ceritakan sedikit tentang dirimu sebagai penulis..." />
                            {form.errors.bio && <p className="mt-1 text-sm text-red-600">{form.errors.bio}</p>}
                        </div>
                        <div>
                            <label className="mb-1 block text-sm font-semibold">Genre yang Ditulis</label>
                            <input value={form.data.genres} onChange={(e) => form.setData('genres', e.target.value)} className="input" placeholder="Contoh: Novel, Cerpen, Puisi, Nonfiksi" />
                            {form.errors.genres && <p className="mt-1 text-sm text-red-600">{form.errors.genres}</p>}
                        </div>
                        <div>
                            <label className="mb-1 block text-sm font-semibold">Contoh Karya (opsional)</label>
                            <input value={form.data.sample_url} onChange={(e) => form.setData('sample_url', e.target.value)} className="input" placeholder="https://... (tautan ke contoh tulisanmu)" />
                            {form.errors.sample_url && <p className="mt-1 text-sm text-red-600">{form.errors.sample_url}</p>}
                        </div>
                        <label className="flex cursor-pointer items-start gap-2 text-sm">
                            <input type="checkbox" checked={form.data.agreed} onChange={(e) => form.setData('agreed', e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-red-600" />
                            <span>Saya menyatakan karya yang saya upload adalah karya orisinal saya sendiri, atau saya memiliki hak/izin untuk menerbitkannya di Ruang Membaca.</span>
                        </label>
                        {form.errors.agreed && <p className="text-sm text-red-600">{form.errors.agreed}</p>}
                        <div><button className="btn-primary" disabled={form.processing}>{form.processing ? 'Mengirim...' : 'Kirim Pengajuan'}</button></div>
                    </form>
                )}
            </div>
        </AppLayout>
    );
}
