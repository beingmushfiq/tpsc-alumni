@php
    $digits = fn ($value) => app()->getLocale() === 'bn' ? strtr((string) $value, array_combine(range(0, 9), mb_str_split('০১২৩৪৫৬৭৮৯'))) : (string) $value;
    $day = fn ($moment) => $moment ? $digits($moment->timezone('Asia/Dhaka')->format('d/m/Y')) : '';
    $profile = $user->profile;
    $facts = [
        $t('person.name') => implode(', ', array_filter([$profile->name_bn, $profile->name_en])),
        $t('person.phone') => $user->phone,
        $t('batch.ssc') => $digits($profile->batch->year),
        $t('data.approval') => $t("me.".['pending' => 'waiting', 'approved' => 'approved', 'rejected' => 'rejected'][$profile->approval]),
        $t('data.joined') => $day($user->created_at),
        $t('profile.who') => $t("who.{$profile->phone_visibility}"),
        $t('data.group') => $profile->study_group ? $t("group.{$profile->study_group}") : '',
        $t('person.profession') => $profile->profession,
        $t('person.city') => $profile->city,
        'Email' => $user->email,
    ];
    foreach ($extra as $question) {
        $facts[$question['name'][app()->getLocale()] ?: $question['name']['bn']] = $answers->readable($question, $profile);
    }
@endphp
<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{{ $t('data.title') }}</title>
<style>
body { font: 17px/1.6 "Anek Bangla", "Noto Sans Bengali", "Nirmala UI", sans-serif; color: #17110f; max-width: 760px; margin: 0 auto; padding: 32px 20px 60px; }
h1 { font-size: 38px; line-height: 1.2; } h2 { font-size: 25px; margin: 40px 0 8px; }
table { width: 100%; border-collapse: collapse; } td, th { text-align: left; vertical-align: top; padding: 9px 12px 9px 0; border-top: 1px solid #c9c1bb; overflow-wrap: anywhere; }
th { font-weight: 600; width: 40%; } img { width: 150px; }
</style>
</head>
<body>
<h1>{{ $t('data.title') }}</h1>
<p>{{ $day(now()) }}</p>
@if ($photo)<img src="{{ $photo }}" alt="">@endif
<table>
@foreach ($facts as $name => $value)
@if (filled($value))<tr><th>{{ $name }}</th><td>{{ $value }}</td></tr>@endif
@endforeach
</table>
@foreach ($user->registrations as $registration)
<h2>{{ app()->getLocale() === 'en' ? $registration->event->title_en : $registration->event->title_bn }}</h2>
<p>{{ $registration->reference }}, {{ $t("status.{$registration->status}") }}</p>
<table>
@foreach ($registration->attendees as $person)
<tr><th>{{ $person->name }}</th><td>{{ implode(', ', array_filter([$t("type.{$person->type}"), $person->tshirt_size, $person->food_choice, $person->price ? '৳'.$digits($person->price) : null, $person->checkIn ? $t('data.entered') : null])) }}</td></tr>
@endforeach
@foreach ($registration->payments as $payment)
<tr><th>{{ $t('me.payment') }}, {{ $day($payment->created_at) }}</th><td>৳{{ $digits($payment->amount) }}, {{ $payment->method }}, {{ $payment->transaction_id }}, {{ $payment->sender_phone }}@if ($payment->reason), {{ $payment->reason }}@endif @if ($payment->refund_reference), {{ $payment->refund_reference }}@endif</td></tr>
@endforeach
</table>
@endforeach
@if ($user->notifications->isNotEmpty())
<h2>{{ $t('me.questions') }}</h2>
<table>
@foreach ($user->notifications as $item)<tr><th>{{ $item->data['text'] }}</th><td>{{ $item->data['answer'] ?? '' }}</td></tr>@endforeach
</table>
@endif
@if ($donor)
<h2>{{ $t('nav.blood') }}</h2>
<p>{{ implode(', ', array_filter([$donor->blood_group, config("community.districts.{$donor->district}")[app()->getLocale()] ?? '', $donor->area, $donor->last_donated_on ? $t('bl.last').': '.$digits($donor->last_donated_on->format('d/m/Y')) : null])) }}</p>
@endif
@foreach ($bloodRequests as $item)
<p>{{ $day($item->created_at) }}: {{ $item->blood_group }}, {{ $item->hospital }}, {{ $item->contact_phone }}. {{ $item->note }}</p>
@endforeach
@foreach ($jobs as $job)
<h2>{{ $job->title }}, {{ $job->company }}</h2>
<p>{!! nl2br(e($job->description."\n".$job->how_to_apply)) !!}</p>
@endforeach
@foreach ($writing as $post)
<h2>{{ $post->title }}</h2>
<p>{!! nl2br(e($post->body)) !!}</p>
@endforeach
@foreach ($pictures as $picture)
<p><img src="data:image/jpeg;base64,{{ base64_encode(Storage::disk('local')->get($picture->path) ?? '') }}" alt="" style="width: 100%">{{ $picture->caption }}</p>
@endforeach
@if ($user->roles->isNotEmpty())
<h2>{{ $t('admin.roles') }}</h2>
<p>{{ $user->roles->map(fn ($role) => $t("role.{$role->role}").($role->batch ? ' '.$digits($role->batch->year) : ''))->implode(', ') }}</p>
@endif
</body>
</html>
