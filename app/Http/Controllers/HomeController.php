<?php

namespace App\Http\Controllers;

use App\Models\Author;
use App\Models\Book;
use App\Models\Category;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();

        $stats = [
            'books' => Book::published()->count(),
            'authors' => Author::count(),
            'users' => User::count(),
            'readers' => (int) Book::sum('reader_count'),
        ];

        // Beranda admin adalah dasbor pengelolaan ringkas, bukan
        // etalase pembaca. Data buku tidak perlu dikirim ke admin.
        if ($user?->isAdmin()) {
            return Inertia::render('Home', [
                'latestBooks' => [],
                'latestArticles' => [],
                'latestZines' => [],
                'popularBooks' => [],
                'featuredBooks' => [],
                'recommendations' => [],
                'categories' => [],
                'stats' => $stats,
            ]);
        }

        $recommendations = Book::published()->with(['author', 'categories'])->withAvg('ratings', 'score')
            ->when($user, function ($query) use ($user) {
                $categoryIds = $user->readingHistories()->with('book.categories')
                    ->latest()->limit(20)->get()
                    ->flatMap(fn ($history) => $history->book->categories->pluck('id'))
                    ->unique();
                if ($categoryIds->isNotEmpty()) {
                    $query->whereHas('categories', fn ($q) => $q->whereIn('categories.id', $categoryIds));
                }
            })
            ->latest()->limit(8)->get();

        // Seksi "Terbaru" di beranda dipisah per jenis konten: buku,
        // artikel, dan zine masing-masing punya daftar sendiri (maks 4),
        // supaya zine/artikel tidak bercampur di bawah judul "Buku".
        $latestByType = fn (string $type) => Book::published()->with(['author', 'categories'])
            ->withAvg('ratings', 'score')
            ->where('type', $type)
            ->latest()->limit(4)->get();

        return Inertia::render('Home', [
            'latestBooks' => $latestByType('book'),
            'latestArticles' => $latestByType('article'),
            'latestZines' => $latestByType('zine'),
            'popularBooks' => Book::published()->with(['author', 'categories'])->withAvg('ratings', 'score')->orderByDesc('reader_count')->limit(8)->get(),
            'featuredBooks' => Book::published()->with(['author', 'categories'])->withAvg('ratings', 'score')->where('is_featured', true)->limit(4)->get(),
            'recommendations' => $recommendations,
            'categories' => Category::withCount(['books' => fn ($q) => $q->where('status', 'published')])->orderByDesc('books_count')->orderBy('name')->get(),
            'stats' => $stats,
        ]);
    }
}
