<?php

namespace App\Support;

use Closure;
use Illuminate\Database\Eloquent\Builder;
use Symfony\Component\HttpFoundation\StreamedResponse;

class Csv
{
    /** @param list<string> $headings */
    public static function download(string $filename, array $headings, Builder $query, Closure $row): StreamedResponse
    {
        return response()->streamDownload(function () use ($headings, $query, $row) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // Excel needs this mark to show Bangla correctly.
            fputcsv($out, $headings, escape: '');
            $query->lazyById(500)->each(fn ($record) => fputcsv($out, array_map(self::safe(...), $row($record)), escape: ''));
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /** Text that starts like a formula would run when the file is opened in Excel. */
    private static function safe(mixed $value): mixed
    {
        return is_string($value) && preg_match('/^[=+\-@\t\r]/', $value) ? "'".$value : $value;
    }
}
