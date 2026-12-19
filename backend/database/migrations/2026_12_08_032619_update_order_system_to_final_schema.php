<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table): void {
            $table->string('category', 100)->default('Lainnya')->after('name');
            $table->string('size_mode', 20)->default('chart')->after('category');
            $table->text('description')->nullable()->after('size_mode');
            $table->string('image_path', 255)->nullable()->after('description');
            $table->boolean('is_active')->default(true)->after('image_path');
        });

        Schema::table('size_charts', function (Blueprint $table): void {
            $table->decimal('width_cm', 6, 2)->nullable()->after('sort_order');
            $table->decimal('length_cm', 6, 2)->nullable()->after('width_cm');
        });

        Schema::table('orders', function (Blueprint $table): void {
            $table->string('draft_id', 80)->nullable()->change();
            $table->string('customer_contact', 100)->nullable()->after('customer_name');
            $table->string('pic_name', 100)->nullable()->after('customer_contact');
            $table->string('pickup_time', 5)->nullable()->after('deadline');
            $table->date('completion_date')->nullable()->after('pickup_time');
            $table->unsignedBigInteger('down_payment')->nullable()->after('status');
            $table->unsignedBigInteger('total_payment')->nullable()->after('down_payment');
            $table->text('order_summary')->nullable()->after('total_payment');
            $table->string('tracking_token', 64)->nullable()->unique()->after('order_summary');
        });

        Schema::table('order_items', function (Blueprint $table): void {
            $table->string('variant', 100)->nullable()->after('material_id');
        });

        Schema::create('order_status_histories', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->string('status', 30)->index();
            $table->text('note')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::dropIfExists('chat_logs');
        Schema::create('chat_logs', function (Blueprint $table): void {
            $table->id();
            $table->string('session_id', 150)->index();
            $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $table->string('draft_id', 80)->nullable()->index();
            $table->string('role', 10);
            $table->text('message');
            $table->string('intent', 100)->nullable();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('site_settings', function (Blueprint $table): void {
            $table->string('key', 100)->primary();
            $table->text('value')->nullable();
        });

        Schema::create('contact_messages', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 150);
            $table->string('contact', 100);
            $table->text('message')->nullable();
            $table->boolean('is_read')->default(false);
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('contact_messages');
        Schema::dropIfExists('site_settings');

        Schema::dropIfExists('chat_logs');
        Schema::create('chat_logs', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $table->uuid('draft_id')->index();
            $table->text('raw_message');
            $table->timestamps();
        });

        Schema::dropIfExists('order_status_histories');

        Schema::table('order_items', function (Blueprint $table): void {
            $table->dropColumn('variant');
        });

        Schema::table('orders', function (Blueprint $table): void {
            $table->dropUnique(['tracking_token']);
            $table->dropColumn([
                'customer_contact',
                'pic_name',
                'pickup_time',
                'completion_date',
                'down_payment',
                'total_payment',
                'order_summary',
                'tracking_token',
            ]);
        });

        Schema::table('size_charts', function (Blueprint $table): void {
            $table->dropColumn(['width_cm', 'length_cm']);
        });

        Schema::table('products', function (Blueprint $table): void {
            $table->dropColumn(['category', 'size_mode', 'description', 'image_path', 'is_active']);
        });
    }
};
