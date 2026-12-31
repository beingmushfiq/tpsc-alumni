<?php

namespace App\Site;

use App\Models\ActivityLog;
use App\Models\SiteDocument;
use App\Models\SiteVersion;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/** Reads, drafts, publishes and restores everything a super admin can change. */
class SiteContent
{
    private const CACHE = 'site.published';

    /** @var array<string, array<string, mixed>>|null */
    private ?array $published = null;

    /** @return array<string, array<string, mixed>> every live document by key */
    public function published(): array
    {
        return $this->published ??= Cache::rememberForever(self::CACHE, function () {
            $saved = SiteDocument::whereNotNull('published')->pluck('published', 'doc_key')->all();

            return [...config('site_defaults'), ...$saved];
        });
    }

    /** @return array<string, mixed>|null */
    public function get(string $key): ?array
    {
        return $this->published()[$key] ?? null;
    }

    /** @return array<string, array{content: array<string, mixed>, revision: int, changed: bool}> what the CMS edits */
    public function drafts(): array
    {
        $rows = SiteDocument::all()->keyBy('doc_key');
        $drafts = [];

        foreach (config('site_defaults') as $key => $content) {
            $drafts[$key] = ['content' => $content, 'revision' => 0, 'changed' => false];
        }

        foreach ($rows as $key => $row) {
            if ($row->draft === null) {
                // A deleted page still counts as a change until it is published.
                unset($drafts[$key]);

                continue;
            }

            $drafts[$key] = ['content' => $row->draft, 'revision' => $row->revision, 'changed' => $this->differs($row)];
        }

        return $drafts;
    }

    /** @return list<string> */
    public function waiting(): array
    {
        return SiteDocument::all()->filter($this->differs(...))->pluck('doc_key')->values()->all();
    }

    /**
     * Saves a draft. Returns the new revision, or null when someone else saved first.
     *
     * @param  array<string, mixed>|null  $content
     */
    public function saveDraft(string $key, ?array $content, int $revision, int $userId): ?int
    {
        return DB::transaction(function () use ($key, $content, $revision, $userId) {
            SiteDocument::query()->insertOrIgnore(['doc_key' => $key, 'revision' => 0, 'created_at' => now(), 'updated_at' => now()]);
            $row = SiteDocument::lockForUpdate()->findOrFail($key);

            if ($row->revision !== $revision) {
                return null;
            }

            if ($content === null && $this->live($row) === null) {
                // Never published, so there is nothing left to take down.
                $row->delete();

                return 0;
            }

            $row->update(['draft' => $content, 'revision' => $revision + 1, 'updated_by' => $userId]);

            return $row->revision;
        });
    }

    public function publish(int $userId): int
    {
        $count = DB::transaction(function () use ($userId) {
            $rows = SiteDocument::lockForUpdate()->get()->filter($this->differs(...));

            foreach ($rows as $row) {
                $before = $this->live($row);

                // The starting content is kept too, so the first change can be undone.
                if ($before !== null && ! SiteVersion::where('doc_key', $row->doc_key)->exists()) {
                    SiteVersion::create(['doc_key' => $row->doc_key, 'content' => $before]);
                }

                if ($row->draft === null) {
                    $row->delete();
                } else {
                    SiteVersion::create(['doc_key' => $row->doc_key, 'content' => $row->draft, 'published_by' => $userId]);
                    $row->update(['published' => $row->draft]);
                }
            }

            if ($rows->isNotEmpty()) {
                ActivityLog::record('site.published', null, ['documents' => $rows->pluck('doc_key')->all()]);
            }

            return $rows->count();
        });

        $this->forget();

        return $count;
    }

    /** Puts every waiting draft back to what is live now. */
    public function discard(): void
    {
        DB::transaction(function () {
            foreach (SiteDocument::lockForUpdate()->get()->filter($this->differs(...)) as $row) {
                $live = $this->live($row);
                $live === null ? $row->delete() : $row->update(['draft' => $live, 'revision' => $row->revision + 1]);
            }
        });
    }

    /** @return Collection<int, SiteVersion> */
    public function versions(string $key): Collection
    {
        return SiteVersion::with('publisher.profile')->where('doc_key', $key)->latest('id')->limit(30)->get();
    }

    public function forget(): void
    {
        $this->published = null;
        Cache::forget(self::CACHE);
    }

    /** @return array<string, mixed>|null */
    private function live(SiteDocument $row): ?array
    {
        return $row->published ?? config('site_defaults')[$row->doc_key] ?? null;
    }

    private function differs(SiteDocument $row): bool
    {
        return $this->sorted($row->draft) !== $this->sorted($this->live($row));
    }

    /** MySQL stores JSON keys in its own order, so both sides are sorted before comparing. */
    private function sorted(mixed $value): mixed
    {
        if (! is_array($value)) {
            return $value;
        }

        if (! array_is_list($value)) {
            ksort($value);
        }

        return array_map($this->sorted(...), $value);
    }
}
