import { useEffect, useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { FileText, Upload as UploadIcon } from 'lucide-react';
import AppLayout from '../../Layouts/AppLayout';

const TYPES = [
    { value: 'book', label: 'Buku' },
    { value: 'article', label: 'Artikel' },
    { value: 'zine', label: 'Zine' },
];

export default function Upload({ categories }) {
    const form = useForm({ title: '', type: 'book', synopsis: '', category_id: '', new_category: '', cover: null, pdf: null, agreed: false });
    const [addingCategory, setAddingCategory] = useState(false);
    const [coverPreview, setCoverPreview] = useState(null);

    useEffect(() => {
        if (!coverPreview) return undefined;
        return () => URL.revokeObjectURL(coverPreview);
    }, [coverPreview]);

    const submit = (e) => {
        e.preventDefault();
        form.post(route('author.upload.store'));
    };

    return (
        <AppLayout>
            <Head title="Upload Karya" />
            <div className="mx-auto max-w-3xl px-4 py-10">
                <h1 className="flex items-center gap-2 text-3xl font-extrabold"><UploadIcon className="text-primary" /> Upload Karya</h1>
                <p className="mt-2 text-muted dark:text-darkmuted">Upload karyamu dalam format PDF. Karya akan direview admin terlebih dahulu sebelum tayang di katalog. Pantau statusnya di <Link href={route('author.works')} className="font-semibold text-primary">Karya Saya</Link>.</p>

                <form onSubmit={submit} className="card mt-6 grid gap-4 p-6" encType="multipart/form-data">
                    <div>
                        <label className="mb-1 block text-sm font-semibold">Judul Karya</label>
                        <input value={form.data.title} onChange={(e) => form.setData('title', e.target.value)} className="input" placeholder="Judul buku / karya" />
                        {form.errors.title && <p className="mt-1 text-sm text-red-600">{form.errors.title}</p>}
                    </div>
                    <div>
                        <label className="mb-1 block text-sm font-semibold">Jenis Karya</label>
                        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Jenis Karya">
                            {TYPES.map((t) => (
                                <button
                                    key={t.value}
                                    type="button"
                                    role="radio"
                                    aria-checked={form.data.type === t.value}
                                    onClick={() => form.setData('type', t.value)}
                                    className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${form.data.type === t.value ? 'border-primary bg-primary text-white' : 'border-gray-300 hover:border-primary dark:border-gray-700'}`}
                                >
                                    {t.label}
                                </button>
                            ))}
                        </div>
                        {form.errors.type && <p className="mt-1 text-sm text-red-600">{form.errors.type}</p>}
                    </div>
                    <div>
                        <label className="mb-1 block text-sm font-semibold">Sinopsis</label>
                        <textarea value={form.data.synopsis} onChange={(e) => form.setData('synopsis', e.target.value)} className="input" rows={4} placeholder="Ceritakan isi karyamu secara singkat..." />
                        {form.errors.synopsis && <p className="mt-1 text-sm text-red-600">{form.errors.synopsis}</p>}
                    </div>
                    <div>
                        <label className="mb-1 block text-sm font-semibold">Kategori</label>
                        <select
                            value={addingCategory ? '__new' : form.data.category_id}
                            onChange={(e) => {
                                if (e.target.value === '__new') {
                                    setAddingCategory(true);
                                    form.setData('category_id', '');
                                } else {
                                    setAddingCategory(false);
                                    form.setData({ ...form.data, category_id: e.target.value, new_category: '' });
                                }
                            }}
                            className="input"
                        >
                            <option value="">-- Pilih kategori --</option>
                            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                            <option value="__new">+ Tambah kategori baru…</option>
                        </select>
                        {addingCategory && (
                            <input
                                value={form.data.new_category}
                                onChange={(e) => form.setData('new_category', e.target.value)}
                                className="input mt-2"
                                placeholder="Nama kategori baru, mis. Puisi Kontemporer"
                                maxLength={60}
                            />
                        )}
                        {form.errors.category_id && <p className="mt-1 text-sm text-red-600">{form.errors.category_id}</p>}
                        {form.errors.new_category && <p className="mt-1 text-sm text-red-600">{form.errors.new_category}</p>}
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                        <div>
                            <label className="mb-1 block text-sm font-semibold">Cover (JPG/PNG/WebP, maks 2 MB)</label>
                            <div className="flex items-start gap-3">
                                <div className="flex aspect-[2/3] w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-primary to-primary-dark text-white">
                                    {coverPreview ? <img src={coverPreview} alt="Preview cover" className="h-full w-full object-cover" /> : <FileText size={22} />}
                                </div>
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => {
                                        const file = e.target.files[0] || null;
                                        form.setData('cover', file);
                                        setCoverPreview(file ? URL.createObjectURL(file) : null);
                                    }}
                                    className="input"
                                />
                            </div>
                            {form.errors.cover && <p className="mt-1 text-sm text-red-600">{form.errors.cover}</p>}
                        </div>
                        <div>
                            <label className="mb-1 block text-sm font-semibold">File PDF (maks 20 MB)</label>
                            <input type="file" accept="application/pdf" onChange={(e) => form.setData('pdf', e.target.files[0] || null)} className="input" />
                            {form.data.pdf && <p className="mt-1 text-sm text-muted dark:text-darkmuted">File terpilih: {form.data.pdf.name}</p>}
                            {form.errors.pdf && <p className="mt-1 text-sm text-red-600">{form.errors.pdf}</p>}
                        </div>
                    </div>
                    <label className="flex cursor-pointer items-start gap-2 text-sm">
                        <input type="checkbox" checked={form.data.agreed} onChange={(e) => form.setData('agreed', e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-red-600" />
                        <span>Saya menyatakan karya ini orisinal milik saya, atau saya memiliki hak/izin untuk menerbitkannya di Ruang Membaca.</span>
                    </label>
                    {form.errors.agreed && <p className="text-sm text-red-600">{form.errors.agreed}</p>}
                    {form.progress && <p className="text-sm text-muted dark:text-darkmuted">Mengupload... {form.progress.percentage}%</p>}
                    <div><button className="btn-primary" disabled={form.processing}>{form.processing ? 'Mengupload...' : 'Upload Karya'}</button></div>
                </form>
            </div>
        </AppLayout>
    );
}
