<?php

/*
 * Writes what the browser-only prototype needs to know from the server's configuration.
 * Run with: php artisan tinker prototype/export.php
 */

use App\Http\Controllers\CmsController;
use App\Models\User;
use App\Site\PageData;
use App\Site\SiteContent;
use Illuminate\Http\Request;

$request = Request::create('/cms');
$request->headers->set('X-Inertia', 'true');
$request->setUserResolver(fn () => new User);
$page = (fn () => $this->props)->call(app()->make(CmsController::class, ['site' => app(SiteContent::class)])->show($request, app(PageData::class)));

file_put_contents(base_path('prototype/data.json'), json_encode([
    'catalogue' => $page['catalogue'],
    'defaults' => config('site_defaults'),
    'bn' => json_decode(file_get_contents(lang_path('bn.json')), true),
    'community' => config('community'),
    'limits' => config('reunion.limits'),
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
