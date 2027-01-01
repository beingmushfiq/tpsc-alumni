<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\ContentReport;
use App\Models\JobAlert;
use App\Models\JobPost;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Openings that members know of. A post goes live at once; members report it and admins remove it. */
class JobController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $admin = $user->hasRole('super_admin');
        $filters = $request->validate([
            'show' => ['nullable', Rule::in(['saved', 'mine', ...($admin ? ['reported'] : [])])],
            'q' => 'nullable|string|max:100',
            'field' => 'nullable|string|max:100',
            'city' => 'nullable|string|max:100',
            'type' => ['nullable', Rule::in(JobPost::TYPES)],
        ]);
        $query = match ($filters['show'] ?? null) {
            'saved' => JobPost::where('status', '!=', 'removed')->whereHas('savers', fn ($savers) => $savers->where('users.id', $user->id)),
            'mine' => JobPost::where('user_id', $user->id),
            'reported' => JobPost::where('status', '!=', 'removed')->whereIn('id', $this->openReports()->select('subject_id')),
            default => JobPost::open(),
        };
        $jobs = $query
            ->when($filters['q'] ?? null, function ($query, $text) {
                $like = '%'.addcslashes($text, '%_\\').'%';
                $query->where(fn ($inner) => $inner->where('title', 'like', $like)->orWhere('company', 'like', $like)->orWhere('description', 'like', $like));
            })
            ->when($filters['field'] ?? null, fn ($query, $field) => $query->where('field', $field))
            ->when($filters['city'] ?? null, fn ($query, $city) => $query->where('city', $city))
            ->when($filters['type'] ?? null, fn ($query, $type) => $query->where('type', $type))
            ->latest('id')->paginate(30)->withQueryString();

        $alert = JobAlert::find($user->id);
        $fresh = $alert ? $alert->newJobs()->pluck('id') : collect();
        // Looking at the plain list is what makes the new ones seen.
        if ($alert && array_filter($filters) === []) {
            $alert->update(['seen_at' => now()]);
        }

        return Inertia::render('jobs/index', [
            ...$this->lists(),
            'filters' => $filters,
            'jobs' => collect($jobs->items())->map(fn (JobPost $job) => [...$job->line(), 'fresh' => $fresh->contains($job->id)]),
            'alert' => $alert?->only(['field', 'city']),
            'reported' => $admin ? $this->openReports()->distinct()->count('subject_id') : null,
            'prev' => $jobs->previousPageUrl(),
            'next' => $jobs->nextPageUrl(),
        ]);
    }

    public function show(Request $request, int $id): Response
    {
        $user = $request->user();
        $admin = $user->hasRole('super_admin');
        $job = JobPost::with('user.profile.batch')->whereHas('user')->findOrFail($id);
        abort_if($job->status === 'removed' && ! $admin && $job->user_id !== $user->id, 404);

        return Inertia::render('jobs/show', [
            ...$this->lists(),
            'job' => [
                ...$job->line(),
                ...$job->only(['description', 'how_to_apply']),
                'poster' => $job->user->profile->displayName(),
                'year' => $job->user->profile->batch->year,
            ],
            'own' => $job->user_id === $user->id,
            'saved' => $job->savers()->where('users.id', $user->id)->exists(),
            'reports' => $admin ? $this->openReports()->where('subject_id', $id)->get(['id', 'reason']) : [],
        ]);
    }

    public function form(Request $request, ?int $id = null): Response
    {
        $job = $id ? JobPost::where('user_id', $request->user()->id)->where('status', '!=', 'removed')->findOrFail($id) : null;

        return Inertia::render('jobs/form', [
            ...$this->lists(),
            'job' => $job ? [...$job->line(), ...$job->only(['description', 'how_to_apply'])] : null,
        ]);
    }

    public function save(Request $request): RedirectResponse
    {
        $today = now('Asia/Dhaka');
        $data = $request->validate([
            'id' => 'nullable|integer',
            'title' => 'required|string|max:200',
            'company' => 'required|string|max:150',
            'city' => ['required', Rule::in(array_keys($this->lists()['places']))],
            'field' => ['required', Rule::in(array_keys(config('community.job_fields')))],
            'type' => ['required', Rule::in(JobPost::TYPES)],
            'description' => 'required|string|max:6000',
            'how_to_apply' => 'required|string|max:1000',
            'deadline' => 'required|date_format:Y-m-d|after_or_equal:'.$today->format('Y-m-d').'|before:'.$today->copy()->addMonths(6)->format('Y-m-d'),
        ]);
        $job = isset($data['id'])
            ? JobPost::where('user_id', $request->user()->id)->where('status', '!=', 'removed')->findOrFail($data['id'])
            : new JobPost(['user_id' => $request->user()->id]);
        unset($data['id']);
        $job->fill([...$data, 'status' => 'open'])->save();

        return redirect("/jobs/{$job->id}")->with('notice', __('Your job post is live.'));
    }

    public function keep(Request $request, int $id): RedirectResponse
    {
        $job = JobPost::where('status', '!=', 'removed')->findOrFail($id);
        $request->validate(['keep' => 'required|boolean']);
        $request->boolean('keep') ? $job->savers()->syncWithoutDetaching([$request->user()->id => ['created_at' => now()]]) : $job->savers()->detach($request->user()->id);

        return back();
    }

    public function close(Request $request, int $id): RedirectResponse
    {
        JobPost::where('user_id', $request->user()->id)->where('status', 'open')->findOrFail($id)->update(['status' => 'closed']);

        return back()->with('notice', __('Saved.'));
    }

    public function report(Request $request, int $id): RedirectResponse
    {
        $reason = $request->validate(['reason' => 'required|string|max:500'])['reason'];
        $job = JobPost::where('status', '!=', 'removed')->where('user_id', '!=', $request->user()->id)->findOrFail($id);
        ContentReport::updateOrCreate(
            ['user_id' => $request->user()->id, 'subject_type' => 'job', 'subject_id' => $job->id],
            ['reason' => $reason, 'status' => 'open', 'handled_by' => null],
        );

        return back()->with('notice', __('Thank you. An admin will look at it.'));
    }

    public function review(Request $request, int $id): RedirectResponse
    {
        $remove = $request->validate(['decision' => ['required', Rule::in(['remove', 'keep'])]])['decision'] === 'remove';

        DB::transaction(function () use ($request, $id, $remove) {
            $job = JobPost::findOrFail($id);
            $remove && $job->update(['status' => 'removed']);
            $this->openReports()->where('subject_id', $id)->update(['status' => $remove ? 'resolved' : 'dismissed', 'handled_by' => $request->user()->id]);
            ActivityLog::record($remove ? 'job.removed' : 'job.kept', $job, ['title' => $job->title]);
        });

        return redirect('/jobs')->with('notice', __('Saved.'));
    }

    public function alert(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'on' => 'required|boolean',
            'field' => ['nullable', Rule::in(array_keys(config('community.job_fields')))],
            'city' => ['nullable', Rule::in(array_keys($this->lists()['places']))],
        ]);

        $request->boolean('on')
            ? JobAlert::updateOrCreate(['user_id' => $request->user()->id], ['field' => $data['field'] ?? null, 'city' => $data['city'] ?? null, 'seen_at' => now()])
            : JobAlert::where('user_id', $request->user()->id)->delete();

        return back()->with('notice', __('Saved.'));
    }

    private function openReports()
    {
        return ContentReport::where('subject_type', 'job')->where('status', 'open');
    }

    /** @return array<string, array<string, array{bn: string, en: string}>> */
    private function lists(): array
    {
        return ['fields' => config('community.job_fields'), 'places' => [...config('community.job_places'), ...config('community.districts')]];
    }
}
