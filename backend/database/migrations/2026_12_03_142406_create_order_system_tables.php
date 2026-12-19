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
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->string('code', 50)->unique();
            $table->string('name', 100);
            $table->timestamps();
        });

        Schema::create('materials', function (Blueprint $table) {
            $table->id();
            $table->string('code', 50)->unique();
            $table->string('name', 100);
            $table->timestamps();
        });

        Schema::create('product_materials', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('material_id')->constrained()->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['product_id', 'material_id']);
        });

        Schema::create('size_charts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->string('size_code', 16);
            $table->unsignedSmallInteger('sort_order');
            $table->timestamps();

            $table->unique(['product_id', 'size_code']);
        });

        Schema::create('colors', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100)->unique();
            $table->timestamps();
        });

        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('order_code', 50)->unique();
            $table->uuid('draft_id')->nullable()->unique();
            $table->string('source', 20)->default('manual');
            $table->string('customer_name', 150);
            $table->date('order_date');
            $table->date('deadline');
            $table->string('status', 30)->default('draft')->index();
            $table->timestamps();
        });

        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->foreignId('material_id')->nullable()->constrained()->restrictOnDelete();
            $table->string('color_name', 100)->nullable();
            $table->unsignedInteger('quantity');
            $table->string('size_mode', 20);
            $table->json('custom_spec')->nullable();
            $table->text('notes')->nullable();
            $table->decimal('unit_price_estimate', 15, 2)->nullable();
            $table->timestamps();
        });

        Schema::create('order_item_sizes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_item_id')->constrained()->cascadeOnDelete();
            $table->string('size_code', 16);
            $table->unsignedInteger('quantity');
            $table->timestamps();

            $table->unique(['order_item_id', 'size_code']);
        });

        Schema::create('chat_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $table->uuid('draft_id')->index();
            $table->text('raw_message');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('chat_logs');
        Schema::dropIfExists('order_item_sizes');
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
        Schema::dropIfExists('colors');
        Schema::dropIfExists('size_charts');
        Schema::dropIfExists('product_materials');
        Schema::dropIfExists('materials');
        Schema::dropIfExists('products');
    }
};
