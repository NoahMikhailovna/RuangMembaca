<?php

namespace App\Filament\Resources;

use App\Filament\Resources\PaymentResource\Pages;
use App\Models\Payment;
use Filament\Actions;
use Filament\Forms;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Tables;
use Filament\Tables\Table;

class PaymentResource extends Resource
{
    protected static ?string $model = Payment::class;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-banknotes';

    protected static string|\UnitEnum|null $navigationGroup = 'Pengguna';

    protected static ?string $modelLabel = 'Pembayaran';

    protected static ?string $pluralModelLabel = 'Pembayaran';

    public static function getNavigationBadge(): ?string
    {
        $waiting = static::getModel()::where('status', Payment::STATUS_AWAITING)->count();

        return $waiting > 0 ? (string) $waiting : null;
    }

    public static function form(Schema $schema): Schema
    {
        return $schema->components([
            Forms\Components\Select::make('user_id')->relationship('user', 'name')->label('Pengguna')->disabled(),
            Forms\Components\Select::make('type')->options([
                Payment::TYPE_PENULIS => 'Aktivasi Penulis',
                Payment::TYPE_DONASI => 'Donasi',
            ])->required(),
            Forms\Components\TextInput::make('amount')->label('Nominal (Rp)')->numeric()->required(),
            Forms\Components\Select::make('status')->options([
                Payment::STATUS_PENDING => 'Menunggu pembayaran',
                Payment::STATUS_AWAITING => 'Menunggu verifikasi',
                Payment::STATUS_PAID => 'Lunas',
                Payment::STATUS_FAILED => 'Gagal/ditolak',
                Payment::STATUS_EXPIRED => 'Kedaluwarsa',
            ])->required(),
            Forms\Components\TextInput::make('gateway')->label('Gateway')->disabled(),
            Forms\Components\TextInput::make('order_id')->label('Kode Unik')->disabled(),
            Forms\Components\TextInput::make('external_id')->label('ID Saweria')->disabled(),
            Forms\Components\DateTimePicker::make('paid_at')->label('Lunas pada'),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('created_at', 'desc')
            ->columns([
                Tables\Columns\TextColumn::make('user.name')->label('Pengguna')->searchable()->placeholder('-'),
                Tables\Columns\TextColumn::make('type')->label('Jenis')->badge()->formatStateUsing(fn (string $state) => $state === Payment::TYPE_PENULIS ? 'Penulis' : 'Donasi'),
                Tables\Columns\TextColumn::make('amount')->label('Nominal')->money('IDR')->sortable(),
                Tables\Columns\TextColumn::make('order_id')->label('Kode Unik')->searchable()->placeholder('-'),
                Tables\Columns\BadgeColumn::make('status')->colors([
                    'warning' => [Payment::STATUS_PENDING, Payment::STATUS_AWAITING],
                    'success' => Payment::STATUS_PAID,
                    'danger' => Payment::STATUS_FAILED,
                    'gray' => Payment::STATUS_EXPIRED,
                ])->formatStateUsing(fn (string $state) => [
                    Payment::STATUS_PENDING => 'Menunggu pembayaran',
                    Payment::STATUS_AWAITING => 'Menunggu verifikasi',
                    Payment::STATUS_PAID => 'Lunas',
                    Payment::STATUS_FAILED => 'Gagal/ditolak',
                    Payment::STATUS_EXPIRED => 'Kedaluwarsa',
                ][$state] ?? $state),
                Tables\Columns\TextColumn::make('created_at')->label('Tanggal')->dateTime()->sortable(),
            ])
            ->filters([
                Tables\Filters\SelectFilter::make('status')->options([
                    Payment::STATUS_PENDING => 'Menunggu pembayaran',
                    Payment::STATUS_AWAITING => 'Menunggu verifikasi',
                    Payment::STATUS_PAID => 'Lunas',
                    Payment::STATUS_FAILED => 'Gagal/ditolak',
                    Payment::STATUS_EXPIRED => 'Kedaluwarsa',
                ]),
                Tables\Filters\SelectFilter::make('type')->label('Jenis')->options([
                    Payment::TYPE_PENULIS => 'Aktivasi Penulis',
                    Payment::TYPE_DONASI => 'Donasi',
                ]),
            ])
            ->recordActions([
                Actions\Action::make('approve')
                    ->label('Setujui')
                    ->icon('heroicon-o-check-circle')
                    ->color('success')
                    ->visible(fn (Payment $record) => in_array($record->status, [Payment::STATUS_PENDING, Payment::STATUS_AWAITING], true))
                    ->requiresConfirmation()
                    ->modalDescription('Tandai pembayaran ini lunas? Bila ini pembayaran penulis, status Penulis pengguna langsung aktif.')
                    ->action(fn (Payment $record) => $record->markAsPaid()),
                Actions\Action::make('reject')
                    ->label('Tolak')
                    ->icon('heroicon-o-x-circle')
                    ->color('danger')
                    ->visible(fn (Payment $record) => in_array($record->status, [Payment::STATUS_PENDING, Payment::STATUS_AWAITING], true))
                    ->requiresConfirmation()
                    ->action(fn (Payment $record) => $record->update(['status' => Payment::STATUS_FAILED])),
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
            'index' => Pages\ListPayments::route('/'),
            'create' => Pages\CreatePayment::route('/create'),
            'edit' => Pages\EditPayment::route('/{record}/edit'),
        ];
    }
}
