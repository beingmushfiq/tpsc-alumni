<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\ApprovalController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BatchController;
use App\Http\Controllers\BloodController;
use App\Http\Controllers\ClubController;
use App\Http\Controllers\ClubDeskController;
use App\Http\Controllers\CmsController;
use App\Http\Controllers\ContributionController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\GateController;
use App\Http\Controllers\GivingController;
use App\Http\Controllers\JobController;
use App\Http\Controllers\MemberController;
use App\Http\Controllers\MembershipController;
use App\Http\Controllers\MentorController;
use App\Http\Controllers\MyDataController;
use App\Http\Controllers\PageController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\QuestionController;
use App\Http\Controllers\RepresentativeController;
use App\Http\Controllers\ReunionController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\SouvenirController;
use App\Http\Controllers\TicketController;
use Illuminate\Support\Facades\Route;

Route::get('/', [PageController::class, 'show']);
// Facebook and WhatsApp fetch this, so it needs no session.
Route::get('/share/{year}.jpg', [PageController::class, 'card'])->whereNumber('year')->withoutMiddleware('web')->middleware('throttle:120,1');
Route::post('/locale', [PageController::class, 'locale']);

Route::middleware('guest')->group(function () {
    Route::get('/join', [AuthController::class, 'join']);
    Route::post('/join', [AuthController::class, 'sendCode'])->middleware('throttle:sms');
    Route::get('/join/code', [AuthController::class, 'code']);
    Route::post('/join/code', [AuthController::class, 'verify'])->middleware('throttle:sign-in');
    Route::get('/login', [AuthController::class, 'login'])->name('login');
    Route::get('/superadmin-login', [AuthController::class, 'superAdmin']);
    Route::post('/superadmin-login', [AuthController::class, 'superAdminPassword'])->middleware('throttle:sign-in');
    Route::post('/login', [AuthController::class, 'password'])->middleware('throttle:sign-in');
});

Route::middleware('module:souvenir')->group(function () {
    Route::get('/souvenir/writings', [SouvenirController::class, 'index']);
    Route::get('/souvenir/{id}', [SouvenirController::class, 'read'])->whereNumber('id');
    Route::get('/gallery', [SouvenirController::class, 'gallery']);
});
Route::middleware('module:events')->prefix('events')->group(function () {
    Route::get('/', [EventController::class, 'index']);
    Route::get('/{id}', [EventController::class, 'show'])->whereNumber('id');
});
Route::middleware('module:giving')->prefix('giving')->group(function () {
    Route::get('/', [GivingController::class, 'index']);
    Route::get('/{id}', [GivingController::class, 'show'])->whereNumber('id');
    Route::post('/{id}', [GivingController::class, 'give'])->whereNumber('id')->middleware('throttle:10,60');
});
Route::get('/certificates/{code}', [ClubController::class, 'certificate'])->middleware('throttle:60,1');
Route::get('/batches/{year}', [BatchController::class, 'show'])->whereNumber('year')->middleware('module:batches');
Route::get('/pictures/{kind}/{id}', [SouvenirController::class, 'picture'])->whereIn('kind', ['small', 'large', 'cover'])->whereNumber('id');

Route::middleware('auth')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/join/profile', [ProfileController::class, 'edit']);
    Route::post('/join/profile', [ProfileController::class, 'update']);

    Route::middleware('profile')->group(function () {
        Route::get('/me', [ProfileController::class, 'me']);
        Route::post('/me/questions/{id}', [ProfileController::class, 'answerQuestion']);
        Route::post('/me/photo', [MyDataController::class, 'savePhoto'])->middleware('throttle:20,60');
        Route::delete('/me/photo', [MyDataController::class, 'removePhoto']);
        Route::get('/me/data', [MyDataController::class, 'show']);
        Route::get('/me/data/download', [MyDataController::class, 'download'])->middleware('throttle:10,60');
        Route::delete('/me', [MyDataController::class, 'destroy'])->middleware('throttle:sign-in');
        Route::get('/photos/{userId}', [MyDataController::class, 'photo'])->whereNumber('userId');
        Route::post('/contact-requests/{id}', [MemberController::class, 'answerContact']);

        Route::post('/representatives', [RepresentativeController::class, 'offer'])->middleware('profile:approved');

        Route::middleware('module:reunion')->group(function () {
            Route::get('/reunion/register', [ReunionController::class, 'edit']);
            Route::post('/reunion/register', [ReunionController::class, 'update']);
            Route::get('/reunion/payment', [ReunionController::class, 'payment']);
            Route::post('/reunion/payment', [ReunionController::class, 'pay'])->middleware('throttle:10,1');

            Route::post('/reunion/cancel', [ReunionController::class, 'cancel']);
            Route::post('/reunion/keep', [ReunionController::class, 'keep']);
        });

        Route::get('/tickets', [TicketController::class, 'index']);
        Route::post('/tickets/{id}/reissue', [TicketController::class, 'reissue'])->middleware('throttle:5,60');
    });

    Route::middleware(['profile:approved', 'module:blood'])->prefix('blood')->group(function () {
        Route::get('/', [BloodController::class, 'index']);
        Route::get('/donor', [BloodController::class, 'donor']);
        Route::post('/donor', [BloodController::class, 'saveDonor']);
        Route::delete('/donor', [BloodController::class, 'stopDonor']);
        Route::get('/request', [BloodController::class, 'create']);
        Route::post('/request', [BloodController::class, 'store'])->middleware('throttle:5,1440');
        Route::post('/requests/{id}/answer', [BloodController::class, 'answer'])->whereNumber('id')->middleware('throttle:30,60');
        Route::post('/requests/{id}/close', [BloodController::class, 'close'])->whereNumber('id');
    });

    Route::middleware(['profile:approved', 'module:jobs'])->prefix('jobs')->group(function () {
        Route::get('/', [JobController::class, 'index']);
        Route::post('/', [JobController::class, 'save'])->middleware('throttle:20,1440');
        Route::get('/new', [JobController::class, 'form']);
        Route::post('/alert', [JobController::class, 'alert']);
        Route::get('/{id}', [JobController::class, 'show'])->whereNumber('id');
        Route::get('/{id}/edit', [JobController::class, 'form'])->whereNumber('id');
        Route::post('/{id}/keep', [JobController::class, 'keep'])->whereNumber('id');
        Route::post('/{id}/close', [JobController::class, 'close'])->whereNumber('id');
        Route::post('/{id}/report', [JobController::class, 'report'])->whereNumber('id')->middleware('throttle:10,60');
        Route::post('/{id}/review', [JobController::class, 'review'])->whereNumber('id')->middleware('role:super_admin');
    });

    Route::middleware(['profile:approved', 'module:events'])->prefix('events')->group(function () {
        Route::post('/{id}/register', [EventController::class, 'register'])->whereNumber('id')->middleware('throttle:10,1');
        Route::post('/{id}/cancel', [EventController::class, 'cancel'])->whereNumber('id');
    });

    Route::middleware(['profile:approved', 'module:mentoring'])->group(function () {
        Route::get('/mentors', [MentorController::class, 'index']);
        Route::post('/mentors', [MentorController::class, 'save'])->middleware('throttle:20,60');
        Route::post('/mentors/{id}/ask', [MentorController::class, 'ask'])->whereNumber('id')->middleware('throttle:10,60');
        Route::post('/mentors/requests/{id}', [MentorController::class, 'answer'])->whereNumber('id');

        Route::get('/questions', [QuestionController::class, 'index']);
        Route::post('/questions', [QuestionController::class, 'store'])->middleware('throttle:10,60');
        Route::get('/questions/{id}', [QuestionController::class, 'show'])->whereNumber('id');
        Route::post('/questions/{id}/answers', [QuestionController::class, 'answer'])->whereNumber('id')->middleware('throttle:30,60');
        Route::delete('/board/{kind}/{id}', [QuestionController::class, 'destroy'])->whereIn('kind', ['question', 'answer'])->whereNumber('id');
        Route::post('/board/{kind}/{id}/report', [QuestionController::class, 'report'])->whereIn('kind', ['question', 'answer'])->whereNumber('id')->middleware('throttle:10,60');
        Route::post('/board/{kind}/{id}/review', [QuestionController::class, 'review'])->whereIn('kind', ['question', 'answer'])->whereNumber('id')->middleware('role:super_admin');
    });

    Route::middleware(['profile:approved', 'module:clubs'])->prefix('clubs')->group(function () {
        Route::get('/', [ClubController::class, 'index']);
        Route::middleware('role:super_admin')->group(function () {
            Route::get('/new', [ClubController::class, 'form']);
            Route::get('/{id}/edit', [ClubController::class, 'form'])->whereNumber('id');
            Route::post('/', [ClubController::class, 'save']);
        });
        Route::get('/{slug}', [ClubController::class, 'show'])->where('slug', '[a-z0-9-]+');
        Route::post('/{id}/join', [ClubController::class, 'join'])->whereNumber('id')->middleware('throttle:20,60');
        Route::post('/{id}/leave', [ClubController::class, 'leave'])->whereNumber('id');
        Route::post('/courses/{id}/enrol', [ClubController::class, 'enrol'])->whereNumber('id')->middleware('throttle:10,60');

        // Only the club's officers and super admins; the controller checks which club.
        Route::prefix('{id}/desk')->whereNumber('id')->group(function () {
            Route::get('/', [ClubDeskController::class, 'show']);
            Route::post('/members/{memberId}', [ClubDeskController::class, 'member'])->whereNumber('memberId');
            Route::post('/courses', [ClubDeskController::class, 'course']);
            Route::post('/courses/{courseId}/certificates', [ClubDeskController::class, 'certificates'])->whereNumber('courseId');
            Route::post('/sessions', [ClubDeskController::class, 'session']);
            Route::post('/sessions/{sessionId}/cancel', [ClubDeskController::class, 'cancelSession'])->whereNumber('sessionId');
            Route::post('/sessions/{sessionId}/attendance', [ClubDeskController::class, 'attendance'])->whereNumber('sessionId');
            Route::post('/materials', [ClubDeskController::class, 'material']);
            Route::delete('/materials/{materialId}', [ClubDeskController::class, 'removeMaterial'])->whereNumber('materialId');
        });
    });

    Route::middleware(['profile:approved', 'module:giving'])->group(function () {
        Route::get('/giving/help', [GivingController::class, 'help']);
        Route::post('/giving/help', [GivingController::class, 'askHelp'])->middleware('throttle:10,60');
    });

    Route::middleware(['profile:approved', 'module:membership'])->group(function () {
        Route::get('/membership', [MembershipController::class, 'show']);
        Route::post('/membership', [MembershipController::class, 'buy'])->middleware('throttle:10,60');
    });

    Route::middleware(['profile:approved', 'module:souvenir'])->group(function () {
        Route::get('/contribute', [ContributionController::class, 'show']);
        Route::post('/contribute/writing', [ContributionController::class, 'saveWriting'])->middleware('throttle:30,60');
        Route::post('/contribute/photo', [ContributionController::class, 'savePhoto'])->middleware('throttle:60,60');
        Route::delete('/contribute/{kind}/{id}', [ContributionController::class, 'remove'])->whereIn('kind', ['writing', 'photo'])->whereNumber('id');
    });

    Route::middleware(['profile:approved', 'module:members'])->group(function () {
        Route::get('/members', [MemberController::class, 'index']);
        Route::post('/members/{userId}/contact', [MemberController::class, 'askContact'])->middleware('throttle:30,60');
    });

    Route::middleware('role:batch_representative,super_admin')->group(function () {
        Route::get('/approvals', [ApprovalController::class, 'index']);
        Route::post('/approvals/{userId}', [ApprovalController::class, 'decide']);
        Route::post('/approvals/{userId}/question', [ApprovalController::class, 'ask']);
    });

    // Only a treasurer handles payments. Even a super admin needs that role as well.
    Route::middleware('role:treasurer')->group(function () {
        Route::get('/money', [PaymentController::class, 'index']);
        Route::post('/money/{id}', [PaymentController::class, 'decide']);
        Route::post('/money/{id}/refund', [PaymentController::class, 'refund']);
        Route::get('/money/export', [PaymentController::class, 'export']);
    });

    Route::middleware('role:treasurer,super_admin')->group(function () {
        Route::get('/funds', [GivingController::class, 'desk']);
        Route::post('/funds/help/{id}', [GivingController::class, 'decide'])->whereNumber('id');
        Route::post('/funds/expenses', [GivingController::class, 'spend'])->middleware('role:treasurer');
        Route::post('/funds', [GivingController::class, 'saveFund'])->middleware('role:super_admin');
        Route::post('/membership/fees', [MembershipController::class, 'saveFees'])->middleware('role:super_admin');
    });

    Route::middleware('role:gate_volunteer,event_manager,super_admin')->group(function () {
        Route::get('/gate', [GateController::class, 'show']);
        Route::post('/gate/scan', [GateController::class, 'scan']);
        Route::post('/gate/search', [GateController::class, 'search']);
        Route::post('/gate/check-ins/{id}', [GateController::class, 'handout']);
    });

    Route::middleware('role:event_manager,super_admin')->group(function () {
        Route::get('/admin', [AdminController::class, 'show']);
        Route::post('/admin/reunion', [AdminController::class, 'saveReunion']);
        Route::get('/admin/people/export', [AdminController::class, 'exportPeople']);
        Route::middleware('module:events')->group(function () {
            Route::get('/events/new', [EventController::class, 'form']);
            Route::get('/events/{id}/edit', [EventController::class, 'form'])->whereNumber('id');
            Route::get('/events/{id}/people', [EventController::class, 'export'])->whereNumber('id');
            Route::post('/events', [EventController::class, 'save']);
        });
    });

    Route::middleware('role:super_admin')->group(function () {
        Route::post('/admin/numbers', [AdminController::class, 'saveNumbers']);
        Route::post('/admin/roles', [AdminController::class, 'addRole']);
        Route::delete('/admin/roles/{id}', [AdminController::class, 'removeRole']);
        Route::post('/admin/offers/{id}', [RepresentativeController::class, 'decide']);

        Route::get('/review', [ReviewController::class, 'index']);
        Route::post('/review/settings', [ReviewController::class, 'settings']);
        Route::post('/review/{kind}/{id}', [ReviewController::class, 'decide'])->whereIn('kind', ['writing', 'photo'])->whereNumber('id');

        Route::get('/cms', [CmsController::class, 'show']);
        Route::put('/cms', [CmsController::class, 'save']);
        Route::post('/cms/pages', [CmsController::class, 'addPage']);
        Route::delete('/cms/pages', [CmsController::class, 'removePage']);
        Route::post('/cms/publish', [CmsController::class, 'publish']);
        Route::post('/cms/discard', [CmsController::class, 'discard']);
        Route::get('/cms/versions', [CmsController::class, 'versions']);
        Route::post('/cms/images', [CmsController::class, 'upload'])->middleware('throttle:60,1');
    });
});

// Last, so a page made in the CMS never hides a part of the platform.
Route::get('/{slug}', [PageController::class, 'show'])->where('slug', '[a-z0-9-]+');
