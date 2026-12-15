<?php

namespace App\Http\Controllers;

use App\Models\Author;
use App\Models\Book;
use App\Models\Category;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class AuthorController extends Controller
{
    public function applyForm(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('Author/Apply', [
            'application' => $user->authorApplication,
            'isAuthor' => $user->isAuthor(),
            'penName' => $user->penName(),
        ]);
    }

    public function applyStore(Request $request): RedirectResponse
    {
        $user = $request->user();

        if ($user->isAuthor()) {
            return redirect()->route('author.works')->with('success', 'Akunmu sudah berstatus Penulis.');
        }

        if ($user->authorApplications()->pending()->exists()) {
            return back()->with('error', 'Pengajuanmu masih menunggu review admin. Mohon tunggu ya.');
        }

        $data = $request->validate([
            'pen_name' => ['required', 'string', 'max:100'],
            'bio' => ['required', 'string', 'max:1000'],
            'genres' => ['required', 'string', 'max:255'],
            'sample_url' => ['nullable', 'url', 'max:255'],
            'agreed' => ['accepted'],
        ], [
            'agreed.accepted' => 'Kamu wajib menyetujui pernyataan orisinalitas untuk mengajukan diri sebagai penulis.',
        ]);

        $user->authorApplications()->create([
            'pen_name' => $data['pen_name'],
            'bio' => $data['bio'],
            'genres' => $data['genres'],
            'sample_url' => $data['sample_url'] ?? null,
            'agreed' => true,
            'status' => 'pending',
        ]);

        return redirect()->route('author.apply')->with('success', 'Pengajuan terkirim! Admin akan meninjaunya, dan kamu akan menerima notifikasi setelah diproses.');
    }

    public function myWorks(Request $request): Response
    {
        abort_unless($request->user()->isAuthor(), 403);

        $works = $request->user()->submittedBooks()
            ->with('categories')
            ->latest()
            ->get(['id', 'type', 'title', 'slug', 'cover_path', 'status', 'reader_count', 'view_count', 'page_count', 'created_at']);

        return Inertia::render('Author/MyWorks', ['works' => $works]);
    }

    public function uploadForm(Request $request): Response
    {
        abort_unless($request->user()->isAuthor(), 403);

        return Inertia::render('Author/Upload', [
            'categories' => Category::orderBy('name')->get(['id', 'name', 'slug']),
        ]);
    }

    public function uploadStore(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->isAuthor(), 403);

        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'type' => ['required', 'in:book,article,zine'],
            'synopsis' => ['required', 'string', 'max:5000'],
            'category_id' => ['nullable', 'required_without:new_category', 'exists:categories,id'],
            'new_category' => ['nullable', 'required_without:category_id', 'string', 'min:2', 'max:60', 'regex:/^[\p{L}\p{N}][\p{L}\p{N} &\/\-\']*$/u'],
            'cover' => ['required', 'image', 'max:2048'],
            'pdf' => ['required', 'file', 'mimes:pdf', 'max:20480'],
            'agreed' => ['accepted'],
        ], [
            'agreed.accepted' => 'Kamu wajib menyetujui pernyataan bahwa karya ini orisinal / kamu berhak menerbitkannya.',
            'pdf.max' => 'Ukuran PDF maksimal 20 MB.',
            'cover.max' => 'Ukuran cover maksimal 2 MB.',
            'type.in' => 'Jenis karya harus Buku, Artikel, atau Zine.',
            'category_id.required_without' => 'Pilih kategori atau tambahkan kategori baru.',
            'new_category.required_without' => 'Pilih kategori atau tambahkan kategori baru.',
            'new_category.regex' => 'Nama kategori hanya boleh berisi huruf, angka, spasi, &, /, -, dan apostrof.',
        ]);

        $categoryId = $this->resolveCategoryId($data);

        $application = $user->approvedApplication();
        $penName = $application?->pen_name ?? $user->name;

        $author = Author::firstOrCreate(
            ['slug' => Str::slug($penName)],
            ['name' => $penName, 'bio' => $application?->bio]
        );

        $slug = Str::slug($data['title']);
        $base = $slug;
        $i = 2;
        while (Book::where('slug', $slug)->exists()) {
            $slug = $base.'-'.$i++;
        }

        $coverPath = $request->file('cover')->store('covers', 'public');
        $pdfPath = $request->file('pdf')->store('books/pdf', 'local');

        $pageCount = $this->countPdfPages(Storage::disk('local')->get($pdfPath) ?? '');

        $book = Book::create([
            'author_id' => $author->id,
            'type' => $data['type'],
            'submitted_by' => $user->id,
            'title' => $data['title'],
            'slug' => $slug,
            'synopsis' => $data['synopsis'],
            'cover_path' => $coverPath,
            'pdf_path' => $pdfPath,
            'page_count' => $pageCount,
            'language' => 'id',
            'status' => 'pending',
        ]);
        $book->categories()->attach($categoryId);

        return redirect()->route('author.works')->with('success', 'Karya berhasil diupload dan sedang menunggu review admin sebelum tayang di katalog.');
    }

    public function publicProfile(User $user): Response
    {
        abort_unless($user->isAuthor(), 404);

        $application = $user->approvedApplication();

        $books = Book::published()
            ->where('submitted_by', $user->id)
            ->with(['author', 'categories'])
            ->withAvg('ratings', 'score')
            ->latest()
            ->get();

        return Inertia::render('Author/Profile', [
            'penulis' => [
                'id' => $user->id,
                'pen_name' => $application?->pen_name ?? $user->name,
                'bio' => $application?->bio ?? $user->bio,
                'genres' => $application?->genres,
                'avatar' => $user->avatar,
                'joined_at' => $user->created_at,
            ],
            'books' => $books,
        ]);
    }

    /**
     * Tentukan kategori karya: pakai kategori terpilih, atau buat kategori
     * baru dari input penulis. Nama baru yang sama dengan kategori lama
     * (tidak peka huruf besar/kecil & spasi berlebih) memakai yang lama,
     * jadi tidak ada kategori dobel.
     */
    private function resolveCategoryId(array $data): int
    {
        $newName = isset($data['new_category'])
            ? trim(preg_replace('/\s+/u', ' ', $data['new_category']))
            : '';

        if ($newName === '') {
            return (int) $data['category_id'];
        }

        $slug = Str::slug($newName);

        $existing = Category::query()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($newName)])
            ->orWhere('slug', $slug)
            ->first();

        if ($existing) {
            return $existing->id;
        }

        $base = $slug;
        $i = 2;
        while (Category::where('slug', $slug)->exists()) {
            $slug = $base.'-'.$i++;
        }

        return Category::create(['name' => $newName, 'slug' => $slug])->id;
    }

    /**
     * Hitung jumlah halaman PDF tanpa dependensi tambahan:
     * hitung objek "/Type /Page" (bukan "/Pages"), fallback ke "/Count" terbesar
     * pada pohon halaman. PDF dengan stream terkompresi bisa menghasilkan 0.
     */
    private function countPdfPages(string $content): int
    {
        if ($content === '') {
            return 0;
        }

        if (preg_match_all('/\/Type\s*\/Page(?![s\w])/', $content, $m) && count($m[0]) > 0) {
            return count($m[0]);
        }

        if (preg_match_all('/\/Count\s+(\d+)/', $content, $m)) {
            return (int) max(array_map('intval', $m[1]));
        }

        return 0;
    }
}
