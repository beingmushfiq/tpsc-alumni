<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="theme-color" content="#0f0c0a">
        <link rel="icon" href="/images/logo.png">
        <title inertia>{{ config('app.name') }}</title>
        @isset($card)
            <meta property="og:type" content="website">
            <meta property="og:title" content="{{ $card['title'] }}">
            <meta property="og:description" content="{{ $card['about'] }}">
            <meta property="og:url" content="{{ $card['url'] }}">
            <meta property="og:image" content="{{ $card['image'] }}">
            <meta property="og:image:width" content="{{ App\Site\BatchCard::WIDTH }}">
            <meta property="og:image:height" content="{{ App\Site\BatchCard::HEIGHT }}">
            <meta name="twitter:card" content="summary_large_image">
        @endisset
        @viteReactRefresh
        @vite('resources/js/app.tsx')
        @inertiaHead
    </head>
    <body>
        @inertia
    </body>
</html>
