<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'auth' => [
                'user' => $request->user() ? [
                    'id' => $request->user()->id,
                    'name' => $request->user()->name,
                    'email' => $request->user()->email,
                    'role' => $request->user()->role,
                    'avatar' => $request->user()->avatar,
                    'is_author' => $request->user()->isAuthor(),
                    'pen_name' => $request->user()->penName(),
                ] : null,
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
            'unreadNotifications' => fn () => $request->user()
                ? $request->user()->unreadNotifications()->count()
                : 0,
            // Daftar pendek untuk panel dropdown notifikasi di navbar
            // (dulu lonceng hanya tautan; panelnya kini dirender lewat
            // portal agar tidak terpotong kontainer navbar).
            'recentNotifications' => fn () => $request->user()
                ? $request->user()->notifications()->latest()->limit(8)->get()
                    ->map(fn ($n) => [
                        'id' => $n->id,
                        'message' => $n->data['message'] ?? 'Notifikasi baru',
                        'created_at' => $n->created_at?->toIso8601String(),
                        'read_at' => $n->read_at?->toIso8601String(),
                    ])->values()
                : [],
        ];
    }
}
