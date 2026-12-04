<?php

namespace App\Filament\Resources\AuthorApplicationResource\Pages;

use App\Filament\Resources\AuthorApplicationResource;
use Filament\Actions;
use Filament\Resources\Pages\ListRecords;

class ListAuthorApplications extends ListRecords
{
    protected static string $resource = AuthorApplicationResource::class;

    protected function getHeaderActions(): array
    {
        return [Actions\CreateAction::make()];
    }
}
