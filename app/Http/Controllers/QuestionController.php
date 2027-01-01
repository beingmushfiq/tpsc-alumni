<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Answer;
use App\Models\ContentReport;
use App\Models\Question;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** An open board: any approved member asks, any approved member answers. */
class QuestionController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $admin = $user->hasRole('super_admin');
        $filters = $request->validate([
            'show' => ['nullable', Rule::in(['mine', 'waiting', ...($admin ? ['reported'] : [])])],
            'q' => 'nullable|string|max:100',
        ]);
        $like = '%'.addcslashes($filters['q'] ?? '', '%_\\').'%';
        $questions = Question::with('user.profile.batch')
            ->withCount(['answers' => fn ($query) => $query->where('is_hidden', false)])
            ->when(($filters['show'] ?? null) !== 'reported', fn ($query) => $query->where('is_hidden', false))
            ->when($filters['q'] ?? null, fn ($query) => $query->where(fn ($inner) => $inner
                ->where('title', 'like', $like)->orWhere('body', 'like', $like)
                ->orWhereHas('answers', fn ($answers) => $answers->where('is_hidden', false)->where('body', 'like', $like))))
            ->when($filters['show'] ?? null, fn ($query, $show) => match ($show) {
                'mine' => $query->where('user_id', $user->id),
                'waiting' => $query->whereDoesntHave('answers', fn ($answers) => $answers->where('is_hidden', false)),
                default => $query->where(fn ($inner) => $inner
                    ->whereIn('id', ContentReport::waiting('question')->select('subject_id'))
                    ->orWhereIn('id', Answer::whereIn('id', ContentReport::waiting('answer')->select('subject_id'))->select('question_id'))),
            })
            ->latest('id')->paginate(30)->withQueryString();

        return Inertia::render('questions/index', [
            'filters' => $filters,
            'questions' => collect($questions->items())->map(fn (Question $question) => [
                ...$question->only(['id', 'title']),
                ...$this->writer($question),
                'answers' => $question->answers_count,
            ]),
            'reported' => $admin ? self::reported() : null,
            'prev' => $questions->previousPageUrl(),
            'next' => $questions->nextPageUrl(),
        ]);
    }

    public static function reported(): int
    {
        return ContentReport::waiting('question')->distinct()->count('subject_id') + ContentReport::waiting('answer')->distinct()->count('subject_id');
    }

    public function show(Request $request, int $id): Response
    {
        $user = $request->user();
        $admin = $user->hasRole('super_admin');
        $question = Question::with('user.profile.batch', 'answers.user.profile.batch')->findOrFail($id);
        abort_if($question->is_hidden && ! $admin, 404);
        $reports = fn (string $type, int $subject) => $admin ? ContentReport::waiting($type)->where('subject_id', $subject)->pluck('reason') : [];

        return Inertia::render('questions/show', [
            'question' => [
                ...$question->only(['id', 'title', 'body', 'is_hidden']),
                ...$this->writer($question),
                'own' => $question->user_id === $user->id,
                'reports' => $reports('question', $question->id),
            ],
            'answers' => $question->answers->filter(fn (Answer $answer) => $admin || ! $answer->is_hidden)->map(fn (Answer $answer) => [
                ...$answer->only(['id', 'body', 'is_hidden']),
                ...$this->writer($answer),
                'own' => $answer->user_id === $user->id,
                'reports' => $reports('answer', $answer->id),
            ])->values(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate(['title' => 'required|string|max:250', 'body' => 'nullable|string|max:5000']);
        $question = Question::create([...$data, 'user_id' => $request->user()->id]);

        return redirect("/questions/{$question->id}")->with('notice', __('Your question is on the board.'));
    }

    public function answer(Request $request, int $id): RedirectResponse
    {
        $data = $request->validate(['body' => 'required|string|max:5000']);
        Question::where('is_hidden', false)->findOrFail($id)->answers()->create([...$data, 'user_id' => $request->user()->id]);

        return back()->with('notice', __('Thank you for answering.'));
    }

    public function destroy(Request $request, string $kind, int $id): RedirectResponse
    {
        $item = $this->find($kind, $id);
        abort_unless($item->user_id === $request->user()->id, 404);
        ContentReport::where('subject_type', $kind)->where('subject_id', $id)->delete();
        $kind === 'question' && ContentReport::where('subject_type', 'answer')->whereIn('subject_id', $item->answers()->pluck('id'))->delete();
        $item->delete();

        return ($kind === 'question' ? redirect('/questions') : back())->with('notice', __('Removed.'));
    }

    public function report(Request $request, string $kind, int $id): RedirectResponse
    {
        $reason = $request->validate(['reason' => 'required|string|max:500'])['reason'];
        $item = $this->find($kind, $id);
        abort_if($item->is_hidden || $item->user_id === $request->user()->id, 404);
        ContentReport::file($request->user(), $kind, $id, $reason);

        return back()->with('notice', __('Thank you. An admin will look at it.'));
    }

    public function review(Request $request, string $kind, int $id): RedirectResponse
    {
        $hide = $request->validate(['decision' => ['required', Rule::in(['remove', 'keep'])]])['decision'] === 'remove';

        DB::transaction(function () use ($request, $kind, $id, $hide) {
            $item = $this->find($kind, $id);
            $item->update(['is_hidden' => $hide]);
            ContentReport::waiting($kind)->where('subject_id', $id)->update(['status' => $hide ? 'resolved' : 'dismissed', 'handled_by' => $request->user()->id]);
            ActivityLog::record($hide ? "{$kind}.hidden" : "{$kind}.kept", $item);
        });

        return back()->with('notice', __('Saved.'));
    }

    private function find(string $kind, int $id): Question|Answer
    {
        return $kind === 'question' ? Question::findOrFail($id) : Answer::findOrFail($id);
    }

    /** @return array<string, mixed> */
    private function writer(Question|Answer $item): array
    {
        return [
            'name' => $item->user?->profile->displayName(),
            'year' => $item->user?->profile->batch->year,
            'at' => $item->created_at->toIso8601String(),
        ];
    }
}
