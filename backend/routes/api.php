<?php

use App\Http\Controllers\Api\AdminAnalyticsController;
use App\Http\Controllers\Api\AdminChatController;
use App\Http\Controllers\Api\AdminContactController;
use App\Http\Controllers\Api\AdminDashboardController;
use App\Http\Controllers\Api\AdminMasterDataController;
use App\Http\Controllers\Api\AdminProductController;
use App\Http\Controllers\Api\AdminSettingController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ChatController;
use App\Http\Controllers\Api\MasterController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\PublicController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Middleware\VerifyChatbotApiKey;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Http\Request;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1');
Route::get('/master/products', [MasterController::class, 'products']);

Route::prefix('public')->group(function (): void {
    Route::get('/catalog', [PublicController::class, 'catalog']);
    Route::get('/color-catalogs/{slug}', [PublicController::class, 'colorCatalogPdf']);
    Route::get('/products/{code}', [PublicController::class, 'showProduct']);
    Route::post('/orders', [PublicController::class, 'storeOrder'])
        ->middleware('throttle:10,1');
    Route::post('/orders/{orderCode}/designs', [PublicController::class, 'storeDesigns'])
        ->middleware('throttle:10,1');
    Route::get('/track/{identifier?}', [PublicController::class, 'track'])
        ->middleware('throttle:20,1');
    Route::post('/contact', [PublicController::class, 'storeContact']);
});

Route::middleware([
    EncryptCookies::class,
    AddQueuedCookiesToResponse::class,
    StartSession::class,
])->prefix('chat')->group(function (): void {
    Route::post('/', [ChatController::class, 'chat']);
    Route::post('/new', [ChatController::class, 'newSession']);
    Route::get('/history', [ChatController::class, 'history']);
    Route::post('/retry-save', [ChatController::class, 'retrySave']);
    Route::get('/health', [ChatController::class, 'health']);
});

Route::post('/orders/draft', [OrderController::class, 'storeDraft'])
    ->middleware(VerifyChatbotApiKey::class);

Route::middleware('auth:sanctum')->group(function (): void {
    Route::get('/user', function (Request $request) {
        return $request->user();
    });

    Route::post('/logout', [AuthController::class, 'logout']);

    Route::get('/orders', [OrderController::class, 'index']);
    Route::post('/orders', [OrderController::class, 'store']);
    Route::get('/orders/{order}', [OrderController::class, 'show']);
    Route::put('/orders/{order}', [OrderController::class, 'update']);
    Route::patch('/orders/{order}/status', [OrderController::class, 'updateStatus']);
    Route::patch('/orders/{order}/schedule', [OrderController::class, 'updateSchedule']);
    Route::post('/orders/{order}/production-photos', [OrderController::class, 'storeProductionPhotos']);
    Route::delete('/orders/{order}/production-photos/{photo}', [OrderController::class, 'destroyProductionPhoto']);

    Route::get('/reports/summary', [ReportController::class, 'summary']);
    Route::get('/reports/export', [ReportController::class, 'export']);

    Route::prefix('admin')->group(function (): void {
        Route::get('/badges', [AdminDashboardController::class, 'badges']);
        Route::get('/dashboard', [AdminDashboardController::class, 'dashboard']);
        Route::get('/pics', [OrderController::class, 'pics']);
        Route::get('/settings', [AdminSettingController::class, 'index']);
        Route::put('/settings', [AdminSettingController::class, 'update']);

        Route::get('/products', [AdminProductController::class, 'index']);
        Route::post('/products', [AdminProductController::class, 'store']);
        Route::put('/products/{product}', [AdminProductController::class, 'update']);
        Route::patch('/products/{product}/toggle', [AdminProductController::class, 'toggle']);
        Route::put('/products/{product}/sizes', [AdminMasterDataController::class, 'syncProductSizes']);

        Route::get('/materials', [AdminMasterDataController::class, 'indexMaterials']);
        Route::post('/materials', [AdminMasterDataController::class, 'storeMaterial']);
        Route::put('/materials/{material}', [AdminMasterDataController::class, 'updateMaterial']);
        Route::delete('/materials/{material}', [AdminMasterDataController::class, 'destroyMaterial']);

        Route::get('/colors', [AdminMasterDataController::class, 'indexColors']);
        Route::post('/colors', [AdminMasterDataController::class, 'storeColor']);
        Route::put('/colors/{color}', [AdminMasterDataController::class, 'updateColor']);
        Route::delete('/colors/{color}', [AdminMasterDataController::class, 'destroyColor']);

        Route::get('/contacts', [AdminContactController::class, 'index']);
        Route::patch('/contacts/{contactMessage}/read', [AdminContactController::class, 'markRead']);
        Route::delete('/contacts/{contactMessage}', [AdminContactController::class, 'destroy']);

        Route::get('/chat/sessions', [AdminChatController::class, 'index']);
        Route::get('/chat/sessions/{sessionId}', [AdminChatController::class, 'show']);

        Route::middleware('throttle:60,1')->group(function (): void {
            Route::get('/analytics/summary', [AdminAnalyticsController::class, 'summary']);
            Route::get('/dataset', [AdminAnalyticsController::class, 'index']);
            Route::get('/dataset/export', [AdminAnalyticsController::class, 'export']);
        });
    });
});
