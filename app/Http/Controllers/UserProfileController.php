<?php

namespace App\Http\Controllers;

use App\Models\Book;
use App\Models\Comment;
use App\Models\CommentReply;
use App\Models\Rating;
use App\Models\Review;
use App\Models\User;
use Inertia\Inertia;
use Inertia\Response;

class UserProfileController extends Controller
{
    public function show(User $user): Response
    {
        $publishedBook = fn ($q) => $q->where('status', 'published');

        $reviews = Review::where('user_id', $user->id)
            ->where('status', 'approved')
            ->whereHas('book', $publishedBook)
            ->with('book:id,title,slug')
            ->latest()
            ->limit(10)
            ->get();

        $scores = Rating::where('user_id', $user->id)
            ->whereIn('book_id', $reviews->pluck('book_id')->unique())
            ->pluck('score', 'book_id');

        $bookSummary = fn ($book) => $book ? [
            'id' => $book->id,
            'title' => $book->title,
            'slug' => $book->slug,
        ] : null;

        $comments = Comment::where('user_id', $user->id)
            ->where('status', 'approved')
            ->whereHas('book', $publishedBook)
            ->with('book:id,title,slug')
            ->latest()
            ->limit(10)
            ->get()
            ->map(fn ($c) => [
                'id' => 'k' . $c->id,
                'body' => $c->body,
                'is_reply' => false,
                'created_at' => $c->created_at,
                'book' => $bookSummary($c->book),
            ]);

        $replies = CommentReply::where('user_id', $user->id)
            ->where('status', 'approved')
            ->whereHas('comment.book', $publishedBook)
            ->with('comment.book:id,title,slug')
            ->latest()
            ->limit(10)
            ->get()
            ->map(fn ($r) => [
                'id' => 'b' . $r->id,
                'body' => $r->body,
                'is_reply' => true,
                'created_at' => $r->created_at,
                'book' => $bookSummary($r->comment?->book),
            ]);

        $activities = $comments->concat($replies)
            ->sortByDesc('created_at')
            ->take(10)
            ->values();

        $books = $user->isAuthor()
            ? Book::published()
                ->where('submitted_by', $user->id)
                ->with(['author', 'categories'])
                ->withAvg('ratings', 'score')
                ->latest()
                ->get()
            : collect();

        return Inertia::render('Users/Profile', [
            'profile' => [
                'id' => $user->id,
                'name' => $user->name,
                'avatar' => $user->avatar,
                'bio' => $user->bio,
                'is_author' => $user->isAuthor(),
                'pen_name' => $user->isAuthor() ? $user->penName() : null,
                'joined_at' => $user->created_at,
            ],
            'stats' => [
                'reviews' => Review::where('user_id', $user->id)->where('status', 'approved')->whereHas('book', $publishedBook)->count(),
                'comments' => Comment::where('user_id', $user->id)->where('status', 'approved')->whereHas('book', $publishedBook)->count()
                    + CommentReply::where('user_id', $user->id)->where('status', 'approved')->whereHas('comment.book', $publishedBook)->count(),
                'finished_books' => $user->readingProgress()->where('is_finished', true)->count(),
                'works' => $books->count(),
            ],
            'reviews' => $reviews->map(fn ($r) => [
                'id' => $r->id,
                'body' => $r->body,
                'score' => $scores[$r->book_id] ?? null,
                'created_at' => $r->created_at,
                'book' => $bookSummary($r->book),
            ]),
            'activities' => $activities,
            'books' => $books,
        ]);
    }
}
