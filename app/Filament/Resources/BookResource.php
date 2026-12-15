<?php

namespace App\Filament\Resources;

use App\Filament\Resources\BookResource\Pages;
use App\Models\Book;
use App\Notifications\AuthorStatusNotification;
use Filament\Forms;
use Filament\Actions;
use Filament\Schemas\Components\Utilities\Set;
use Filament\Schemas\Schema;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;

class BookResource extends Resource
{
    protected static ?string $model = Book::class;

    protected static string | \BackedEnum | null $navigationIcon = 'heroicon-o-book-open';

    protected static string | \UnitEnum | null $navigationGroup = 'Katalog';

    public static function form(Schema $schema): Schema
    {
        return $schema->components([
                Forms\Components\Select::make('author_id')->relationship('author', 'name')->searchable()->preload()->required(),
                Forms\Components\TextInput::make('title')->required()->maxLength(255)->live(onBlur: true)
                    ->afterStateUpdated(fn (Set $set, ?string $state) => $set('slug', \Illuminate\Support\Str::slug((string) $state))),
                Forms\Components\TextInput::make('slug')->required()->unique(ignoreRecord: true),
                Forms\Components\Textarea::make('synopsis')->rows(4)->columnSpanFull(),
                Forms\Components\FileUpload::make('cover_path')->label('Cover')->image()->disk('public')->directory('covers'),
                Forms\Components\FileUpload::make('pdf_path')->label('File PDF')->acceptedFileTypes(['application/pdf'])->disk('local')->directory('books/pdf'),
                Forms\Components\TextInput::make('isbn')->maxLength(20),
                Forms\Components\TextInput::make('publisher'),
                Forms\Components\TextInput::make('published_year')->numeric(),
                Forms\Components\TextInput::make('page_count')->numeric()->default(0),
                Forms\Components\Select::make('type')->label('Jenis Konten')->options(['book' => 'Buku', 'article' => 'Artikel', 'zine' => 'Zine'])->default('book')->required(),
                Forms\Components\TextInput::make('journal_name')->label('Nama Jurnal'),
                Forms\Components\TextInput::make('journal_volume')->label('Volume Jurnal')->maxLength(50),
                Forms\Components\TextInput::make('journal_issue')->label('Nomor Jurnal')->maxLength(50),
                Forms\Components\TextInput::make('source_name')->label('Sumber'),
                Forms\Components\TextInput::make('source_url')->label('URL Sumber')->url(),
                Forms\Components\Textarea::make('license')->label('Lisensi')->rows(2)->columnSpanFull(),
                Forms\Components\Select::make('license_tier')->label('Tier Lisensi')->options(['NC' => 'NC (NonCommercial)'])->nullable()->placeholder('—'),
                Forms\Components\Select::make('categories')->relationship('categories', 'name')->multiple()->preload(),
                Forms\Components\Toggle::make('is_featured')->label('Pilihan'),
                Forms\Components\Select::make('status')->options(['published' => 'Published', 'draft' => 'Draft', 'pending' => 'Menunggu Review', 'rejected' => 'Ditolak'])->default('published')->required(),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                Tables\Columns\TextColumn::make('title')->searchable()->sortable(), Tables\Columns\TextColumn::make('author.name')->searchable(), Tables\Columns\TextColumn::make('submitter.name')->label('Pengirim')->placeholder('Admin'), Tables\Columns\BadgeColumn::make('type')->label('Jenis')->colors(['gray' => 'book', 'info' => 'article', 'warning' => 'zine']), Tables\Columns\TextColumn::make('categories.name')->label('Kategori')->badge(), Tables\Columns\TextColumn::make('license_tier')->label('Tier')->placeholder('—'), Tables\Columns\TextColumn::make('reader_count')->numeric()->sortable(), Tables\Columns\TextColumn::make('download_count')->numeric(), Tables\Columns\BadgeColumn::make('status')->colors(['success' => 'published', 'warning' => 'pending', 'danger' => 'rejected', 'gray' => 'draft']),
            ])
            ->filters([
                Tables\Filters\SelectFilter::make('status')->options(['published' => 'Published', 'draft' => 'Draft', 'pending' => 'Menunggu Review', 'rejected' => 'Ditolak']),
                Tables\Filters\SelectFilter::make('type')->label('Jenis')->options(['book' => 'Buku', 'article' => 'Artikel', 'zine' => 'Zine']),
            ])
            ->recordActions([
                Actions\Action::make('approveBook')
                    ->label('Setujui Terbit')
                    ->icon('heroicon-o-check-circle')
                    ->color('success')
                    ->visible(fn (Book $record) => $record->status === 'pending')
                    ->requiresConfirmation()
                    ->action(function (Book $record) {
                        $record->update(['status' => 'published']);
                        $record->submitter?->notify(new AuthorStatusNotification(
                            'book_approved',
                            'Karyamu "'.$record->title.'" sudah disetujui dan sekarang tayang di katalog Ruang Membaca.',
                            route('books.show', $record)
                        ));
                    }),
                Actions\Action::make('rejectBook')
                    ->label('Tolak Karya')
                    ->icon('heroicon-o-x-circle')
                    ->color('danger')
                    ->visible(fn (Book $record) => $record->status === 'pending')
                    ->requiresConfirmation()
                    ->action(function (Book $record) {
                        $record->update(['status' => 'rejected']);
                        $record->submitter?->notify(new AuthorStatusNotification(
                            'book_rejected',
                            'Karyamu "'.$record->title.'" belum disetujui admin untuk diterbitkan.',
                            route('author.works')
                        ));
                    }),
                Actions\EditAction::make(),
                Actions\DeleteAction::make(),
            ])
            ->toolbarActions([
                Actions\BulkActionGroup::make([
                    Actions\DeleteBulkAction::make(),
                ]),
            ]);
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListBooks::route('/'),
            'create' => Pages\CreateBook::route('/create'),
            'edit' => Pages\EditBook::route('/{record}/edit'),
        ];
    }
}
