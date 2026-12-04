<?php

namespace App\Filament\Resources;

use App\Filament\Resources\AuthorApplicationResource\Pages;
use App\Models\AuthorApplication;
use App\Notifications\AuthorStatusNotification;
use Filament\Actions;
use Filament\Forms;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Tables;
use Filament\Tables\Table;

class AuthorApplicationResource extends Resource
{
    protected static ?string $model = AuthorApplication::class;

    protected static string | \BackedEnum | null $navigationIcon = 'heroicon-o-pencil-square';

    protected static string | \UnitEnum | null $navigationGroup = 'Pengguna';

    protected static ?string $modelLabel = 'Pengajuan Penulis';

    protected static ?string $pluralModelLabel = 'Pengajuan Penulis';

    public static function getNavigationBadge(): ?string
    {
        $pending = static::getModel()::where('status', 'pending')->count();

        return $pending > 0 ? (string) $pending : null;
    }

    public static function form(Schema $schema): Schema
    {
        return $schema->components([
            Forms\Components\Select::make('user_id')->relationship('user', 'name')->label('Pengguna')->disabled(),
            Forms\Components\TextInput::make('pen_name')->label('Nama Pena')->required()->maxLength(100),
            Forms\Components\Textarea::make('bio')->label('Bio')->rows(3)->columnSpanFull(),
            Forms\Components\TextInput::make('genres')->label('Genre')->required()->maxLength(255),
            Forms\Components\TextInput::make('sample_url')->label('Contoh Karya (URL)')->url(),
            Forms\Components\Toggle::make('agreed')->label('Setuju pernyataan orisinalitas')->disabled(),
            Forms\Components\Select::make('status')->options([
                'pending' => 'Pending',
                'approved' => 'Disetujui',
                'rejected' => 'Ditolak',
            ])->required()->default('pending'),
            Forms\Components\DateTimePicker::make('reviewed_at')->label('Direview pada'),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('created_at', 'desc')
            ->columns([
                Tables\Columns\TextColumn::make('user.name')->label('Pengguna')->searchable(),
                Tables\Columns\TextColumn::make('pen_name')->label('Nama Pena')->searchable(),
                Tables\Columns\TextColumn::make('genres')->label('Genre')->limit(30),
                Tables\Columns\TextColumn::make('sample_url')->label('Contoh Karya')->url(fn (AuthorApplication $record) => $record->sample_url)->openUrlInNewTab()->placeholder('-')->limit(30),
                Tables\Columns\BadgeColumn::make('status')->colors([
                    'warning' => 'pending',
                    'success' => 'approved',
                    'danger' => 'rejected',
                ]),
                Tables\Columns\TextColumn::make('created_at')->label('Tanggal')->dateTime()->sortable(),
            ])
            ->filters([
                Tables\Filters\SelectFilter::make('status')->options([
                    'pending' => 'Pending',
                    'approved' => 'Disetujui',
                    'rejected' => 'Ditolak',
                ]),
            ])
            ->recordActions([
                Actions\Action::make('approve')
                    ->label('Setujui')
                    ->icon('heroicon-o-check-circle')
                    ->color('success')
                    ->visible(fn (AuthorApplication $record) => $record->status === 'pending')
                    ->requiresConfirmation()
                    ->action(function (AuthorApplication $record) {
                        $record->update(['status' => 'approved', 'reviewed_at' => now()]);
                        $record->user->update(['is_author' => true]);
                        $record->user->notify(new AuthorStatusNotification(
                            'author_application_approved',
                            'Selamat! Pengajuan penulis kamu disetujui. Sekarang kamu bisa mengupload karya ke Ruang Membaca.',
                            route('author.upload')
                        ));
                    }),
                Actions\Action::make('reject')
                    ->label('Tolak')
                    ->icon('heroicon-o-x-circle')
                    ->color('danger')
                    ->visible(fn (AuthorApplication $record) => $record->status === 'pending')
                    ->requiresConfirmation()
                    ->action(function (AuthorApplication $record) {
                        $record->update(['status' => 'rejected', 'reviewed_at' => now()]);
                        $record->user->notify(new AuthorStatusNotification(
                            'author_application_rejected',
                            'Pengajuan penulis kamu belum disetujui admin. Kamu bisa mengajukan lagi nanti.',
                            route('author.apply')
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
            'index' => Pages\ListAuthorApplications::route('/'),
            'create' => Pages\CreateAuthorApplication::route('/create'),
            'edit' => Pages\EditAuthorApplication::route('/{record}/edit'),
        ];
    }
}
