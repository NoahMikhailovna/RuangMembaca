import { Head } from '@inertiajs/react';
import { BookOpen } from 'lucide-react';
import AppLayout from '../../Layouts/AppLayout';
import BookCard from '../../Components/BookCard';

const avatarUrl = (avatar) => (avatar && avatar.startsWith('http') ? avatar : `/storage/${avatar}`);

export default function Profile({ penulis, books }) {
    return (
        <AppLayout>
            <Head title={`Penulis: ${penulis.pen_name}`} />
            <div className="mx-auto max-w-7xl px-4 py-10">
                <div className="card flex flex-col items-center gap-5 p-8 text-center sm:flex-row sm:text-left">
                    {penulis.avatar ? (
                        <img src={avatarUrl(penulis.avatar)} alt={penulis.pen_name} className="h-24 w-24 shrink-0 rounded-full object-cover" />
                    ) : (
                        <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-primary text-3xl font-extrabold text-white">{penulis.pen_name.charAt(0)}</div>
                    )}
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-primary">Penulis Ruang Membaca</p>
                        <h1 className="mt-1 text-3xl font-extrabold">{penulis.pen_name}</h1>
                        {penulis.genres && <p className="mt-1 text-sm font-semibold text-muted dark:text-darkmuted">Genre: {penulis.genres}</p>}
                        {penulis.bio && <p className="mt-2 leading-relaxed text-muted dark:text-darkmuted">{penulis.bio}</p>}
                        <p className="mt-2 text-sm text-muted dark:text-darkmuted">{books.length} karya diterbitkan</p>
                    </div>
                </div>

                <h2 className="mb-4 mt-10 text-2xl font-extrabold">Karya {penulis.pen_name}</h2>
                {books.length === 0 ? (
                    <div className="card p-8 text-center">
                        <BookOpen className="mx-auto text-muted" size={40} />
                        <p className="mt-3 font-semibold">Penulis ini belum memiliki karya yang tayang</p>
                    </div>
                ) : (
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                        {books.map((b) => <BookCard key={b.id} book={b} />)}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
