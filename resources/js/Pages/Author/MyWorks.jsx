import { Head, Link } from '@inertiajs/react';
import { BookOpen, Eye, Upload } from 'lucide-react';
import AppLayout from '../../Layouts/AppLayout';

const STATUS = {
    pending: { label: 'Menunggu Review', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
    published: { label: 'Tayang', cls: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300' },
    rejected: { label: 'Ditolak', cls: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300' },
    draft: { label: 'Draft', cls: 'bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-300' },
};

const TYPES = {
    book: { label: 'Buku', cls: 'bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-300' },
    article: { label: 'Artikel', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300' },
    zine: { label: 'Zine', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
};

export default function MyWorks({ works }) {
    return (
        <AppLayout>
            <Head title="Karya Saya" />
            <div className="mx-auto max-w-5xl px-4 py-10">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-3xl font-extrabold">Karya Saya</h1>
                    <Link href={route('author.upload')} className="btn-primary"><Upload size={18} /> Upload Karya</Link>
                </div>
                <p className="mt-2 text-muted dark:text-darkmuted">Karya yang kamu upload akan direview admin terlebih dahulu sebelum tayang di katalog.</p>

                {works.length === 0 ? (
                    <div className="card mt-8 p-8 text-center">
                        <BookOpen className="mx-auto text-muted" size={40} />
                        <p className="mt-3 font-semibold">Belum ada karya yang diupload</p>
                        <p className="mt-1 text-sm text-muted dark:text-darkmuted">Mulai bagikan tulisanmu dengan mengupload karya pertamamu.</p>
                        <Link href={route('author.upload')} className="btn-primary mt-4 inline-flex">Upload Karya Pertama</Link>
                    </div>
                ) : (
                    <div className="mt-6 grid gap-4">
                        {works.map((w) => {
                            const st = STATUS[w.status] || STATUS.draft;
                            return (
                                <div key={w.id} className="card flex gap-4 p-4">
                                    <div className="flex aspect-[2/3] w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-primary to-primary-dark text-white">
                                        {w.cover_path ? <img src={`/storage/${w.cover_path}`} alt={w.title} className="h-full w-full object-cover" /> : <BookOpen size={22} />}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            {w.status === 'published' ? (
                                                <Link href={route('books.show', w.slug)} className="font-bold transition hover:text-primary">{w.title}</Link>
                                            ) : (
                                                <span className="font-bold">{w.title}</span>
                                            )}
                                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${(TYPES[w.type] || TYPES.book).cls}`}>{(TYPES[w.type] || TYPES.book).label}</span>
                                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${st.cls}`}>{st.label}</span>
                                        </div>
                                        <p className="mt-1 text-sm text-muted dark:text-darkmuted">
                                            {(w.categories || []).map((c) => c.name).join(', ') || 'Tanpa kategori'} - {w.page_count} halaman
                                        </p>
                                        <p className="mt-1 flex items-center gap-1 text-sm text-muted dark:text-darkmuted">
                                            <Eye size={15} /> {w.reader_count} dilihat - {w.view_count} kali dibuka halamannya
                                        </p>
                                        {w.status === 'pending' && <p className="mt-1 text-sm text-amber-600 dark:text-amber-400">Menunggu review admin sebelum tayang di katalog.</p>}
                                        {w.status === 'rejected' && <p className="mt-1 text-sm text-red-600 dark:text-red-400">Karya ini belum disetujui admin. Silakan perbaiki dan upload ulang, atau hubungi admin.</p>}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
