import { Head, Link, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';

export default function ResetPassword({ token, email }) {
    const { data, setData, post, processing, errors } = useForm({
        token,
        email: email || '',
        password: '',
        password_confirmation: '',
    });

    const submit = (e) => {
        e.preventDefault();
        post(route('password.update'));
    };

    return (
        <AppLayout>
            <Head title="Buat Password Baru" />
            <div className="mx-auto max-w-md px-4 py-14">
                <div className="card p-8">
                    <h1 className="text-2xl font-extrabold">Buat Password Baru</h1>
                    <p className="mt-2 text-sm text-muted dark:text-darkmuted">Masukkan password baru untuk akunmu, lalu masuk lagi dengan password tersebut.</p>
                    <form onSubmit={submit} className="mt-6 space-y-4">
                        <div>
                            <label className="mb-1 block text-sm font-semibold">Email</label>
                            <input type="email" value={data.email} onChange={(e) => setData('email', e.target.value)} className="input" autoComplete="email" />
                            {errors.email && <p className="mt-1 text-sm text-primary">{errors.email}</p>}
                        </div>
                        <div>
                            <label className="mb-1 block text-sm font-semibold">Password Baru</label>
                            <input type="password" value={data.password} onChange={(e) => setData('password', e.target.value)} className="input" autoComplete="new-password" />
                            {errors.password && <p className="mt-1 text-sm text-primary">{errors.password}</p>}
                        </div>
                        <div>
                            <label className="mb-1 block text-sm font-semibold">Konfirmasi Password Baru</label>
                            <input type="password" value={data.password_confirmation} onChange={(e) => setData('password_confirmation', e.target.value)} className="input" autoComplete="new-password" />
                            {errors.password_confirmation && <p className="mt-1 text-sm text-primary">{errors.password_confirmation}</p>}
                        </div>

                        <button disabled={processing} className="btn-primary w-full">{processing ? 'Memproses...' : 'Simpan Password Baru'}</button>
                    </form>
                    <p className="mt-4 text-center text-sm text-muted dark:text-darkmuted">
                        Tautan kedaluwarsa? <Link href={route('password.request')} className="font-semibold text-primary">Minta tautan baru</Link>
                    </p>
                </div>
            </div>
        </AppLayout>
    );
}
