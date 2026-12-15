import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { BookOpen, Bookmark, Download, Heart, MessageCircle, ShoppingBag, Sparkles, Trash2 } from 'lucide-react';
import AppLayout from '../../Layouts/AppLayout';
import BookCard from '../../Components/BookCard';
import StarRating from '../../Components/StarRating';

export default function Show({ book, userState, related, submitter, book_summary }) {
    const { auth } = usePage().props;
    const isAdmin = auth.user?.role === 'admin';
    const isUser = !!auth.user && !isAdmin;
    const reviewForm = useForm({ body: userState?.myReview?.body || '' });
    const commentForm = useForm({ body: '' });

    const post = (name, params) => router.post(route(name, params), {}, { preserveScroll: true });

    return (
        <AppLayout>
            <Head title={book.title} />
            <div className="mx-auto max-w-7xl px-4 py-10">
                <div className="grid gap-8 md:grid-cols-[280px_1fr]">
                    <div className="card flex aspect-[2/3] w-full items-center justify-center overflow-hidden bg-gradient-to-br from-primary to-primary-dark text-white">
                        {book.cover_path ? <img src={`/storage/${book.cover_path}`} alt={book.title} className="h-full w-full object-cover" /> : (
                            <div className="px-6 text-center">
                                <BookOpen className="mx-auto mb-3" size={48} />
                                <p className="text-xl font-extrabold">{book.title}</p>
                                <p className="mt-1 text-sm opacity-80">{book.author?.name}</p>
                            </div>
                        )}
                    </div>
                    <div>
                        <div className="flex flex-wrap gap-1">
                            {book.type === 'article' && <span className="rounded-full bg-neutral-900 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-white">Artikel</span>}
                            {book.type === 'zine' && <span className="rounded-full bg-amber-400 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-neutral-900">Zine</span>}
                            {(book.categories || []).map((c) => <span key={c.id} className="rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-white">{c.name}</span>)}
                        </div>
                        <h1 className="mt-3 text-3xl font-extrabold md:text-4xl">{book.title}</h1>
                        <p className="mt-1 text-lg text-muted dark:text-darkmuted">{submitter ? <Link href={route('author.profile', submitter.id)} className="font-semibold text-primary hover:underline">{book.author?.name}</Link> : book.author?.name} - {book.published_year} - {book.page_count} halaman</p>
                        {book.type === 'article' && book.journal_name && (
                            <p className="mt-1 text-sm text-muted dark:text-darkmuted">
                                Jurnal: <span className="font-semibold">{book.journal_name}</span>
                                {book.journal_volume && <> · Vol. {book.journal_volume}</>}
                                {book.journal_issue && <> No. {book.journal_issue}</>}
                                {book.published_year && <> ({book.published_year})</>}
                            </p>
                        )}
                        {submitter && <p className="mt-1 text-sm text-muted dark:text-darkmuted">Karya kiriman penulis Ruang Membaca - <Link href={route('author.profile', submitter.id)} className="font-semibold text-primary hover:underline">lihat profil penulis</Link></p>}
                        <div className="mt-3 flex items-center gap-4">
                            <StarRating book={book} value={userState?.myRating || 0} />
                            <span className="font-semibold">{book.ratings_avg_score ? Number(book.ratings_avg_score).toFixed(1) : '-'}/5</span>
                            <span className="text-muted dark:text-darkmuted">{book.reader_count} dilihat - {book.ratings_count} rating</span>
                        </div>
                        <p className="mt-5 leading-relaxed text-muted dark:text-darkmuted">{book.synopsis}</p>

                        <div className="mt-6 flex flex-wrap gap-2">
                            {isUser ? (
                                <Link href={route('reader.show', book.slug)} className="btn-primary"><BookOpen size={18} /> Baca Buku</Link>
                            ) : !auth.user ? (
                                <Link href={route('login')} className="btn-primary"><BookOpen size={18} /> Masuk untuk Membaca</Link>
                            ) : null}
                            {!isAdmin && book.pdf_path && <a href={route('books.download', book.slug)} className="btn-secondary"><Download size={18} /> Download PDF</a>}
                            {isUser && (
                                <>
                                    <button onClick={() => post('books.favorite', book.id)} className={`btn-secondary ${userState?.isFavorite ? '!border-primary !text-primary' : ''}`}><Heart size={18} /> Favorit</button>
                                    <button onClick={() => post('books.wishlist', book.id)} className={`btn-secondary ${userState?.isWishlist ? '!border-primary !text-primary' : ''}`}><ShoppingBag size={18} /> Wishlist</button>
                                </>
                            )}
                        </div>
                        {!isAdmin && userState?.progress && (
                            <div className="mt-6 max-w-md">
                                <p className="mb-1 text-sm font-semibold">Progress membaca: {Number(userState.progress.progress_percent).toFixed(0)}% (halaman {userState.progress.current_page})</p>
                                <div className="h-2.5 overflow-hidden rounded-full bg-line dark:bg-ink-border">
                                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${userState.progress.progress_percent}%` }} />
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {(book.source_name || book.license) && (
                    <section className="card mt-10 p-6">
                        <h2 className="text-xl font-extrabold">Sumber &amp; Lisensi</h2>
                        <div className="mt-3 space-y-1.5 text-sm leading-relaxed text-muted dark:text-darkmuted">
                            {book.source_name && (
                                <p>Sumber: {book.source_url ? <a href={book.source_url} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">{book.source_name}</a> : book.source_name}</p>
                            )}
                            {book.license && <p className="whitespace-pre-line">Lisensi: {book.license}</p>}
                        </div>
                    </section>
                )}

                {book_summary && (
                    <section className="card mt-10 p-6">
                        <h2 className="flex items-center gap-2 text-xl font-extrabold"><Sparkles className="text-primary" size={20} /> Ringkasan Buku</h2>
                        <p className="mt-3 whitespace-pre-line leading-relaxed text-muted dark:text-darkmuted">{book_summary}</p>
                    </section>
                )}

                <section className="card mt-10 p-6">
                    <h2 className="text-xl font-extrabold">Ulasan</h2>
                    {isUser ? (
                        <form onSubmit={(e) => { e.preventDefault(); reviewForm.post(route('books.reviews.store', book.id), { preserveScroll: true }); }} className="mt-3">
                            <textarea value={reviewForm.data.body} onChange={(e) => reviewForm.setData('body', e.target.value)} className="input" rows={3} placeholder="Bagikan pendapatmu tentang buku ini..." />
                            <button className="btn-primary mt-3" disabled={reviewForm.processing}>{userState?.myReview ? 'Perbarui Ulasan' : 'Kirim Ulasan'}</button>
                        </form>
                    ) : !auth.user ? (
                        <p className="mt-3 text-muted dark:text-darkmuted"><Link href={route('login')} className="font-semibold text-primary">Masuk</Link> untuk menulis ulasan tentang buku ini.</p>
                    ) : null}
                    <div className="mt-6 space-y-4">
                        {(book.reviews || []).filter((r) => r.status === 'approved').map((r) => (
                            <div key={r.id} className="border-b border-line pb-3 dark:border-ink-border">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-start gap-2.5">
                                        <UserAvatar user={r.user} />
                                        <div>
                                            <p className="font-semibold"><UserNameLink user={r.user} /></p>
                                            <p className="text-muted dark:text-darkmuted">{r.body}</p>
                                        </div>
                                    </div>
                                    {auth.user && r.user_id === auth.user.id && (
                                        <button onClick={() => router.delete(route('reviews.destroy', r.id), { preserveScroll: true })} className="rounded-full p-2 text-primary transition hover:bg-soft dark:hover:bg-ink-bg" aria-label="Hapus ulasan"><Trash2 size={16} /></button>
                                    )}
                                </div>
                            </div>
                        ))}
                        {(book.reviews || []).filter((r) => r.status === 'approved').length === 0 && <p className="text-muted dark:text-darkmuted">Belum ada ulasan untuk buku ini.</p>}
                    </div>
                </section>

                <section className="card mt-6 p-6">
                    <h2 className="flex items-center gap-2 text-xl font-extrabold"><MessageCircle className="text-primary" /> Diskusi</h2>
                    {isUser && (
                        <form onSubmit={(e) => { e.preventDefault(); commentForm.post(route('books.comments.store', book.id), { preserveScroll: true, onSuccess: () => commentForm.reset() }); }} className="mt-3 flex gap-2">
                            <input value={commentForm.data.body} onChange={(e) => commentForm.setData('body', e.target.value)} className="input" placeholder="Tulis komentar..." />
                            <button className="btn-primary" disabled={commentForm.processing}>Kirim</button>
                        </form>
                    )}
                    <div className="mt-5 space-y-5">
                        {(book.comments || []).filter((c) => c.status === 'approved').map((c) => (
                            <CommentItem key={c.id} comment={c} canReply={isUser} />
                        ))}
                    </div>
                </section>

                {related?.length > 0 && (
                    <section className="mt-10">
                        <h2 className="mb-4 text-2xl font-extrabold">Buku Terkait</h2>
                        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                            {related.map((b) => <BookCard key={b.id} book={b} />)}
                        </div>
                    </section>
                )}
            </div>
        </AppLayout>
    );
}

const avatarUrl = (avatar) => (avatar && avatar.startsWith('http') ? avatar : `/storage/${avatar}`);

function UserAvatar({ user, small = false }) {
    if (!user) return null;
    const size = small ? 'h-6 w-6 text-[10px]' : 'h-8 w-8 text-xs';
    if (user.avatar) {
        return <img src={avatarUrl(user.avatar)} alt={user.name} className={`${size} shrink-0 rounded-full object-cover`} />;
    }
    return <span className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-primary font-bold text-white`}>{user.name?.charAt(0)}</span>;
}

function UserNameLink({ user }) {
    if (!user) return <span>Pengguna terhapus</span>;
    return <Link href={route('users.profile', user.id)} className="transition hover:text-primary hover:underline">{user.name}</Link>;
}

function CommentItem({ comment, canReply }) {
    const { auth } = usePage().props;
    const isAdmin = auth.user?.role === 'admin';
    const isUser = !!auth.user && !isAdmin;
    const replyForm = useForm({ body: '' });
    const deleteButton = (id) => (
        <button onClick={() => router.delete(route('comments.destroy', id), { preserveScroll: true })} className="rounded-full p-1.5 text-primary transition hover:bg-soft dark:hover:bg-ink-bg" aria-label="Hapus komentar"><Trash2 size={14} /></button>
    );
    return (
        <div className="border-b border-line pb-4 dark:border-ink-border">
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                    <UserAvatar user={comment.user} />
                    <div>
                        <p className="font-semibold"><UserNameLink user={comment.user} /></p>
                        <p className="text-muted dark:text-darkmuted">{comment.body}</p>
                    </div>
                </div>
                {auth.user && comment.user_id === auth.user.id && deleteButton(comment.id)}
            </div>
            <div className="ml-6 mt-3 space-y-2">
                {(comment.replies || []).filter((r) => r.status === 'approved').map((r) => (
                    <div key={r.id} className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2">
                            <UserAvatar user={r.user} small />
                            <div>
                                <p className="text-sm font-semibold"><UserNameLink user={r.user} /></p>
                                <p className="text-sm text-muted dark:text-darkmuted">{r.body}</p>
                            </div>
                        </div>
                        {auth.user && r.user_id === auth.user.id && deleteButton(r.id)}
                    </div>
                ))}
                {canReply && (
                    <form onSubmit={(e) => { e.preventDefault(); replyForm.post(route('comments.reply', comment.id), { preserveScroll: true, onSuccess: () => replyForm.reset() }); }} className="flex gap-2">
                        <input value={replyForm.data.body} onChange={(e) => replyForm.setData('body', e.target.value)} className="input !py-1.5 text-sm" placeholder="Balas komentar..." />
                        <button className="btn-secondary !px-3 !py-1.5 text-sm">Balas</button>
                    </form>
                )}
            </div>
        </div>
    );
}
