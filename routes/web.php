<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\ApprovalController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\GateController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\MemberController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ReunionController;
use App\Http\Controllers\TicketController;
use Illuminate\Support\Facades\Route;

Route::get('/', [HomeController::class, 'show']);
Route::post('/locale', [HomeController::class, 'locale']);

Route::middleware('guest')->group(function () {
    Route::get('/join', [AuthController::class, 'join']);
    Route::post('/join', [AuthController::class, 'sendCode'])->middleware('throttle:sms');
    Route::get('/join/code', [AuthController::class, 'code']);
    Route::post('/join/code', [AuthController::class, 'verify'])->middleware('throttle:sign-in');
    Route::get('/login', [AuthController::class, 'login'])->name('login');
    Route::post('/login', [AuthController::class, 'password'])->middleware('throttle:sign-in');
});

Route::middleware('auth')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/join/profile', [ProfileController::class, 'edit']);
    Route::post('/join/profile', [ProfileController::class, 'update']);

    Route::middleware('profile')->group(function () {
        Route::get('/me', [ProfileController::class, 'me']);
        Route::post('/me/questions/{id}', [ProfileController::class, 'answerQuestion']);
        Route::post('/contact-requests/{id}', [MemberController::class, 'answerContact']);

        Route::get('/reunion/register', [ReunionController::class, 'edit']);
        Route::post('/reunion/register', [ReunionController::class, 'update']);
        Route::get('/reunion/payment', [ReunionController::class, 'payment']);
        Route::post('/reunion/payment', [ReunionController::class, 'pay'])->middleware('throttle:10,1');

        Route::get('/tickets', [TicketController::class, 'index']);
        Route::post('/tickets/{id}/reissue', [TicketController::class, 'reissue'])->middleware('throttle:5,60');
    });

    Route::middleware('profile:approved')->group(function () {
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
        Route::get('/money/export', [PaymentController::class, 'export']);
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
    });

    Route::middleware('role:super_admin')->group(function () {
        Route::post('/admin/numbers', [AdminController::class, 'saveNumbers']);
        Route::post('/admin/roles', [AdminController::class, 'addRole']);
        Route::delete('/admin/roles/{id}', [AdminController::class, 'removeRole']);
    });
});
