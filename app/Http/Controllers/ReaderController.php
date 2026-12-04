<?php

namespace App\Http\Controllers;

use App\Models\Book;
use App\Models\ReadingProgress;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReaderController extends Controller
{
    private function guardReadable(Request $request, Book $book): void
    {
        $user = $request->user();
        $allowed = $book->status === 'published'
            || ($user && ($user->isAdmin() || $user->id === $book->submitted_by));
        abort_unless($allowed, 404);
    }

    public function show(Request $request, Book $book): Response
    {
        $this->guardReadable($request, $book);
        $progress = ReadingProgress::firstOrCreate(
            ['user_id' => $request->user()->id, 'book_id' => $book->id],
            ['current_page' => 1, 'total_pages' => $book->page_count]
        );

        $book->increment('reader_count');
        $request->user()->readingHistories()->create([
            'book_id' => $book->id,
            'page' => $progress->current_page,
            'read_at' => now(),
        ]);

        $startPage = null;
        if ($request->has('page')) {
            $requested = $request->integer('page');
            $maxPage = $book->page_count ?: $progress->total_pages;
            $startPage = $maxPage > 0 ? max(1, min($requested, $maxPage)) : max(1, $requested);
        }

        return Inertia::render('Reader/Show', [
            'book' => $book->load('author'),
            'progress' => $progress,
            'startPage' => $startPage,
            'bookmarks' => $request->user()->bookmarks()->where('book_id', $book->id)->orderBy('page')->get(),
            'notes' => $request->user()->personalNotes()->where('book_id', $book->id)->orderBy('page')->get(['id', 'page', 'title', 'body', 'updated_at']),
            'pdfUrl' => $book->pdf_path ? route('books.pdf', $book) : null,
            'bookSummary' => $book->summary()->value('summary'),
        ]);
    }

    public function streamPdf(Request $request, Book $book): StreamedResponse
    {
        $this->guardReadable($request, $book);
        abort_unless($book->pdf_path && Storage::disk('local')->exists($book->pdf_path), 404);

        return Storage::disk('local')->response($book->pdf_path, $book->slug.'.pdf', [
            'Content-Type' => 'application/pdf',
        ]);
    }

    public function download(Request $request, Book $book): StreamedResponse|RedirectResponse
    {
        $this->guardReadable($request, $book);
        if (! $book->pdf_path || ! Storage::disk('local')->exists($book->pdf_path)) {
            return back()->with('error', 'File PDF belum tersedia untuk buku ini. Admin dapat mengunggahnya melalui Filament.');
        }

        $book->increment('download_count');

        return Storage::disk('local')->download($book->pdf_path, $book->slug.'.pdf');
    }
}
