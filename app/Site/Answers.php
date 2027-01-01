<?php

namespace App\Site;

use App\Models\Profile;
use Illuminate\Validation\Rule;

/** The sign-up questions a super admin sets, and the answers to them. */
class Answers
{
    public function __construct(private SiteContent $site) {}

    /** @return list<array<string, mixed>> */
    public function questions(): array
    {
        return array_values(array_filter($this->site->get('form')['questions'], fn (array $question) => ! $question['hidden']));
    }

    /** @return array<string, mixed> validation rules for one form */
    public function rules(): array
    {
        $rules = [];

        foreach ($this->questions() as $question) {
            $need = $question['required'] ? 'required' : 'nullable';
            $choices = array_column($question['options'], 'id');
            $field = $this->field($question['id']);
            $rules[$field] = match (true) {
                $question['id'] === 'study_group' => [$need, Rule::in(['science', 'humanities', 'business', 'other'])],
                $question['kind'] === 'one' => [$need, Rule::in($choices)],
                $question['kind'] === 'many' => [$need, 'array'],
                $question['kind'] === 'yesno' => [$need, Rule::in(['yes', 'no'])],
                $question['kind'] === 'date' => [$need, 'date_format:Y-m-d'],
                $question['id'] === 'city' => [$need, 'string', 'max:100'],
                $question['id'] === 'profession' => [$need, 'string', 'max:120'],
                default => [$need, 'string', 'max:500'],
            };

            if ($question['kind'] === 'many') {
                $rules["{$field}.*"] = [Rule::in($choices)];
            }
        }

        return $rules;
    }

    /** @return array<string, string> the question itself, so an error names what the member sees */
    public function names(): array
    {
        $locale = app()->getLocale();

        return collect($this->questions())->mapWithKeys(fn (array $question) => [
            $this->field($question['id']) => $question['name'][$locale] ?: $question['name']['bn'],
        ])->all();
    }

    /**
     * Fills the profile. Answers to questions that are hidden or gone are kept as they were.
     *
     * @param  array<string, mixed>  $data
     */
    public function fill(Profile $profile, array $data): void
    {
        $own = $profile->answers ?? [];

        foreach ($this->questions() as $question) {
            $id = $question['id'];

            if (isset(SiteRules::BUILT_IN[$id])) {
                $profile->{$id} = $data['answers'][$id] ?? null;
            } else {
                $own[$id] = $data['answers'][$id] ?? null;
            }
        }

        $profile->answers = $own ?: null;
    }

    /** @return array<string, mixed> */
    public function of(?Profile $profile): array
    {
        return $profile ? [...($profile->answers ?? []), ...$profile->only(array_keys(SiteRules::BUILT_IN))] : [];
    }

    /** @return list<array<string, mixed>> the added questions, for the Excel lists */
    public function extra(): array
    {
        return array_values(array_filter($this->site->get('form')['questions'], fn (array $question) => ! isset(SiteRules::BUILT_IN[$question['id']])));
    }

    /** @param array<string, mixed> $question */
    public function readable(array $question, ?Profile $profile): string
    {
        $answer = $profile?->answers[$question['id']] ?? null;

        if ($answer === null || $answer === []) {
            return '';
        }

        $names = collect($question['options'])->mapWithKeys(fn (array $option) => [$option['id'] => $option['name']['bn']]);

        return match ($question['kind']) {
            'one', 'many' => collect((array) $answer)->map(fn (string $id) => $names->get($id, $id))->implode(', '),
            'yesno' => $answer === 'yes' ? 'হ্যাঁ' : 'না',
            default => (string) $answer,
        };
    }

    private function field(string $id): string
    {
        return "answers.{$id}";
    }
}
