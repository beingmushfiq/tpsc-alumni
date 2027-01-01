<?php

namespace App\Providers;

use App\Services\Sms\LogSmsSender;
use App\Services\Sms\SmsSender;
use App\Site\SiteContent;
use App\Site\SiteTranslator;
use App\Support\Phone;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Translation\Translator;
use InvalidArgumentException;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(SmsSender::class, fn () => match (config('services.sms.driver')) {
            'log' => new LogSmsSender,
            default => throw new InvalidArgumentException('Unknown SMS_DRIVER.'),
        });

        $this->app->scoped(SiteContent::class);
        $this->app->extend('translator', function (Translator $original) {
            $translator = new SiteTranslator($original->getLoader(), $original->getLocale());
            $translator->setFallback($original->getFallback());

            return $translator;
        });
    }

    public function boot(): void
    {
        Model::preventLazyLoading(! $this->app->isProduction());

        $number = fn (Request $request) => Phone::normalize($request->input('phone') ?? $request->session()->get('join.phone')) ?? 'name-'.mb_strtolower(mb_substr((string) $request->string('username'), 0, 60));

        // SMS costs money and can be abused, so limits apply to the number and to the connection.
        RateLimiter::for('sms', fn (Request $request) => [
            Limit::perMinute(1)->by('sms-minute:'.$number($request)),
            Limit::perHour(5)->by('sms-hour:'.$number($request)),
            Limit::perHour(30)->by('sms-ip:'.$request->ip()),
        ]);

        RateLimiter::for('sign-in', fn (Request $request) => [
            Limit::perMinute(5)->by('sign-in:'.$number($request).$request->ip()),
            Limit::perHour(30)->by('sign-in-number:'.$number($request)),
        ]);
    }
}
