import { Head, Link } from '@inertiajs/react';
import { BookOpen, MessageCircle, PenLine, Star } from 'lucide-react';
import AppLayout from '../../Layouts/AppLayout';
import BookCard from '../../Components/BookCard';

const avatarUrl = (avatar) => (avatar && avatar.startsWith('http') ? avatar : `/storage/${avatar}`);

const formatDate = (value, options = { day: 'numeric', month: 'long', year: 'numeric' }) =>
    new Intl.DateTimeFormat('id-ID', options).format(new Date(value));

function Stars({ score }) {
    if (!score) return null;
    return (
        <span className="flex items-center gap-0.5" aria-label={`Rating ${score} dari 5`}>
            {[1, 2, 3, 4, 5].map((i) => (
                <Star key={i} size={14} className={i <= score ? 'fill-amber-400 text-amber-400' : 'text-gray-300'} />
            ))}
        </span>
    );
}

export default function Profile({ profile, stats, reviews, activities, books }) {
    const statItems = [
        { label: 'Ulasan', value: stats.reviews },
        { label: 'Komentar', value: stats.comments },
        { label: 'Buku Selesai Dibaca', value: stats.finished_books },
        ...(profile.is_author ? [{ label: 'Karya Terbit', value: stats.works }] : []),
    ];

    return (
        <AppLayout>
            <Head title={`Profil: ${profile.name}`} />
            <div className="mx-auto max-w-7xl px-4 py-10">
                <div className="card flex flex-col items-center gap-5 p-8 text-center sm:flex-row sm:text-left">
                    {profile.avatar ? (
                        <img src={avatarUrl(profile.avatar)} alt={profile.name} className="h-24 w-24 shrink-0 rounded-full object-cover" />
                    ) : (
                        <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-primary text-3xl font-extrabold text-white">{profile.name.charAt(0)}</div>
                    )}
                    <div>
                        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                            <h1 className="text-3xl font-extrabold">{profile.name}</h1>
                            {profile.is_author && (
                                <Link href={route('author.profile', profile.id)} className="rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-white transition hover:opacity-90">
                                    Penulis{profile.pen_name ? `: ${profile.pen_name}` : ''}
                                </Link>
                            )}
                        </div>
                        <p className="mt-1 text-sm text-muted dark:text-darkmuted">Bergabung sejak {formatDate(profile.joined_at, { month: 'long', year: 'numeric' })}</p>
                        {profile.bio && <p className="mt-2 leading-relaxed text-muted dark:text-darkmuted">{profile.bio}</p>}
                    </div>
                </div>

                <div className={`mt-6 grid gap-4 ${profile.is_author ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-3'}`}>
                    {statItems.map((s) => (
                        <div key={s.label} className="card p-5 text-center">
                            <p className="text-3xl font-extrabold text-primary">{s.value}</p>
                            <p className="mt-1 text-sm font-semibold text-muted dark:text-darkmuted">{s.label}</p>
                        </div>
                    ))}
                </div>

                {profile.is_author && (
                    <>
                        <h2 className="mb-4 mt-10 text-2xl font-extrabold">Karya {profile.pen_name || profile.name}</h2>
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
                    </>
                )}

                <div className="mt-10 grid gap-6 lg:grid-cols-2">
                    <section className="card p-6">
                        <h2 className="flex items-center gap-2 text-xl font-extrabold"><PenLine className="text-primary" size={20} /> Ulasan Terbaru</h2>
                        <div className="mt-5 space-y-4">
                            {reviews.length === 0 && <p className="text-muted dark:text-darkmuted">Belum ada ulasan.</p>}
                            {reviews.map((r) => (
                                <div key={r.id} className="border-b border-line pb-3 last:border-0 dark:border-ink-border">
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                        {r.book && <Link href={route('books.show', r.book.slug)} className="font-semibold text-primary hover:underline">{r.book.title}</Link>}
                                        <Stars score={r.score} />
                                    </div>
                                    <p className="mt-1 text-muted dark:text-darkmuted">{r.body}</p>
                                    <p className="mt-1 text-xs text-muted dark:text-darkmuted">{formatDate(r.created_at)}</p>
                                </div>
                            ))}
                        </div>
                    </section>

                    <section className="card p-6">
                        <h2 className="flex items-center gap-2 text-xl font-extrabold"><MessageCircle className="text-primary" size={20} /> Aktivitas Diskusi</h2>
                        <div className="mt-5 space-y-4">
                            {activities.length === 0 && <p className="text-muted dark:text-darkmuted">Belum ada komentar di diskusi.</p>}
                            {activities.map((a) => (
                                <div key={a.id} className="border-b border-line pb-3 last:border-0 dark:border-ink-border">
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                        {a.book && <Link href={route('books.show', a.book.slug)} className="font-semibold text-primary hover:underline">{a.book.title}</Link>}
                                        {a.is_reply && <span className="rounded-full bg-soft px-2 py-0.5 text-xs font-semibold text-primary dark:bg-ink-bg">Balasan</span>}
                                    </div>
                                    <p className="mt-1 text-muted dark:text-darkmuted">{a.body}</p>
                                    <p className="mt-1 text-xs text-muted dark:text-darkmuted">{formatDate(a.created_at)}</p>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>
            </div>
        </AppLayout>
    );
}
