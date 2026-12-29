<?php

namespace App\Http\Controllers;

use App\Models\Book;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class MuseumController extends Controller
{
    public function index(Request $request): Response
    {
        // Buku 3D yang bisa dibaca di Ruang 3D: pdf_url HANYA untuk
        // pengguna login (tamu hanya pratinjau sampul + ajakan login;
        // admin juga tidak menerima pdf_url karena akun admin terpisah
        // untuk pengelolaan, bukan membaca), plus halaman awal dari
        // progres reader yang sudah ada agar lanjut membaca.
        $authUser = $request->user()?->isAdmin() ? null : $request->user();
        $progressMap = $authUser
            ? $authUser->readingProgress()->pluck('current_page', 'book_id')
            : collect();
        $format = fn (Book $book) => [
            'id' => $book->id,
            'title' => $book->title,
            'slug' => $book->slug,
            'author' => $book->author?->name,
            'cover_url' => $this->coverUrl($book->cover_path),
            'type' => $book->type,
            'page_count' => $book->page_count,
            // Genre hanya dikirim bila relasinya dimuat (tanpa query per buku).
            'categories' => $book->relationLoaded('categories') ? $book->categories->pluck('name') : [],
            'pdf_url' => $authUser && $book->pdf_path ? route('books.pdf', $book) : null,
            'start_page' => $authUser ? (int) ($progressMap[$book->id] ?? 1) : 1,
        ];

        // Dinding Pilihan dulu, supaya rak bisa menghindarinya dan tidak
        // ada judul yang tampil dua kali di ruangan yang sama.
        // Unggulan & rak aula KHUSUS buku (type=book): artikel dan
        // zine punya ruangannya sendiri, tidak ikut terpajang di
        // Rak Buku (termasuk lewat pengisi rak dari unggulan).
        $featured = Book::published()->with('author')
            ->where('type', 'book')
            ->where('is_featured', true)
            ->orderByDesc('reader_count')
            ->limit(5)
            ->get();

        if ($featured->count() < 3) {
            $featured = $featured->concat(
                Book::published()->with('author')
                    ->where('type', 'book')
                    ->whereNotIn('id', $featured->pluck('id'))
                    ->orderByDesc('reader_count')
                    ->limit(5 - $featured->count())
                    ->get()
            );
        }

        $featuredBooks = $featured->map($format)->values();

        // RAK BERGILIR: tiap kunjungan rak diisi 24 buku ACAK dari katalog
        // (di luar buku Dinding Pilihan), bukan lagi 24 buku terlaris yang
        // sama terus. Kunjungan berikutnya besar kemungkinan menampilkan
        // buku lain, jadi lama-lama semua buku pernah kepajang di ruangan.
        // Buku yang tidak tampil di rak tetap bisa dicari lewat katalog.
        // KHUSUS type=book — dulu tanpa saringan jenis, artikel/zine
        // ikut terpajang face-out di antara punggung buku rak aula.
        $shelfBooks = Book::published()->with('author')
            ->where('type', 'book')
            ->whereNotIn('id', $featured->pluck('id'))
            ->inRandomOrder()
            ->limit(24)
            ->get()
            ->map($format)
            ->values();

        // Pengaman katalog kecil: kalau buku di luar unggulan kurang dari
        // 24, lengkapi rak dari buku unggulan yang belum tampil di rak.
        if ($shelfBooks->count() < 24) {
            $shelfBooks = $shelfBooks->concat(
                $featuredBooks->reject(
                    fn ($book) => $shelfBooks->contains('slug', $book['slug'])
                )->take(24 - $shelfBooks->count())
            )->values();
        }

        // Daftar lengkap untuk panel katalog di dalam Ruang 3D: memilih
        // buku tidak lagi dilempar ke halaman katalog — semua buku
        // published bisa dicari & dipilih dari overlay di atas ruangan.
        $allBooks = Book::published()->with(['author', 'categories'])
            ->orderBy('title')
            ->get()
            ->map($format)
            ->values();

        // Ekspansi Ruang 3D: koleksi artikel & zine untuk dua ruangan
        // baru (Ruang Artikel & Ruang Zine). Daftar lengkap yang ringan
        // untuk panel di dalam 3D, plus subset pajangan untuk rak/papan
        // di ruangan masing-masing.
        $formatMeta = fn (Book $book) => [
            ...$format($book),
            'journal_name' => $book->journal_name,
            'year' => $book->published_year,
            'theme' => $book->categories->first()?->name,
        ];

        $articles = Book::published()->with(['author', 'categories'])
            ->where('type', 'article')
            ->orderBy('title')
            ->get()
            ->map($formatMeta)
            ->values();

        $zines = Book::published()->with(['author', 'categories'])
            ->where('type', 'zine')
            ->orderBy('title')
            ->get()
            ->map($formatMeta)
            ->values();

        // Pajangan Ruang Zine: 24 zine acak per kunjungan (pola sama
        // dengan Rak Bergilir di aula — kunjungan berikut bisa beda).
        $zineDisplay = Book::published()->with('author')
            ->where('type', 'zine')
            ->inRandomOrder()
            ->limit(24)
            ->get()
            ->map($format)
            ->values();

        // Pajangan Ruang Artikel: campuran artikel terbaru (berdasarkan
        // tahun terbit) dan acakan sisanya — 10 untuk papan pajang
        // dinding + meja baca.
        $articleDisplay = Book::published()->with('author')
            ->where('type', 'article')
            ->orderByDesc('published_year')
            ->orderBy('title')
            ->limit(5)
            ->get();

        if ($articleDisplay->count() < 10) {
            $articleDisplay = $articleDisplay->concat(
                Book::published()->with('author')
                    ->where('type', 'article')
                    ->whereNotIn('id', $articleDisplay->pluck('id'))
                    ->inRandomOrder()
                    ->limit(10 - $articleDisplay->count())
                    ->get()
            );
        }

        $articleDisplay = $articleDisplay->map($format)->values();

        $user = $request->user();

        // Panel Meja Penulis di dalam Ruang 3D: status penulis & pengajuan
        // terakhir user (null untuk tamu — panel menampilkan ajakan masuk).
        $authorPanel = null;
        if ($user && ! $user->isAdmin()) {
            $application = $user->authorApplication;
            $authorPanel = [
                'is_author' => $user->isAuthor(),
                'pen_name' => $user->penName(),
                'application' => $application ? [
                    'status' => $application->status,
                    'pen_name' => $application->pen_name,
                    'genres' => $application->genres,
                ] : null,
            ];
        }

        // Panel Rak Saya di dalam Ruang 3D: data pribadi user login saja
        // (bookmark, favorit, riwayat bacaan) — untuk tamu dikirim null
        // supaya tidak ada data pribadi yang bocor ke pengunjung.
        $myShelf = null;
        if ($user && ! $user->isAdmin()) {
            $myShelf = [
                'bookmarks' => $user->bookmarks()->with('book.author')
                    ->whereHas('book')
                    ->orderByDesc('updated_at')
                    ->limit(12)
                    ->get()
                    ->map(fn ($bm) => [
                        ...$format($bm->book),
                        'page' => $bm->page,
                        'label' => $bm->label,
                    ])
                    ->values(),
                'favorites' => $user->favorites()->with('book.author')
                    ->whereHas('book')
                    ->latest()
                    ->limit(12)
                    ->get()
                    ->map(fn ($fav) => $format($fav->book))
                    ->values(),
                'history' => $user->readingProgress()->with('book.author')
                    ->whereHas('book')
                    ->orderByDesc('last_read_at')
                    ->limit(12)
                    ->get()
                    ->map(fn ($prog) => [
                        ...$format($prog->book),
                        'current_page' => $prog->current_page,
                        'total_pages' => $prog->total_pages,
                        'is_finished' => (bool) $prog->is_finished,
                    ])
                    ->values(),
            ];
        }

        return Inertia::render('Museum/Index', [
            'shelfBooks' => $shelfBooks,
            'featuredBooks' => $featuredBooks,
            'allBooks' => $allBooks,
            'totalBooks' => $allBooks->count(),
            'authorPanel' => $authorPanel,
            'myShelf' => $myShelf,
            'articles' => $articles,
            'zines' => $zines,
            'zineDisplay' => $zineDisplay,
            'articleDisplay' => $articleDisplay,
        ]);
    }

    /**
     * URL cover mengikuti aturan katalog existing: cover_path adalah path
     * di disk public sehingga ditampilkan sebagai /storage/<path>; bila
     * suatu saat isinya URL penuh (http/https), pakai apa adanya.
     */
    private function coverUrl(?string $path): ?string
    {
        if (! $path) {
            return null;
        }

        if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://')) {
            return $path;
        }

        return '/storage/'.ltrim($path, '/');
    }
}
