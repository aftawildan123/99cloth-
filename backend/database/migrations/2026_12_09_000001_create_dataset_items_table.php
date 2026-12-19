<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('dataset_items', function (Blueprint $table): void {
            $table->id();
            $table->string('origin', 10)->index();
            $table->string('order_code', 40)->index();
            $table->string('product_type', 30);
            $table->string('produk_label', 60);
            $table->string('material', 40);
            $table->string('variant', 30)->default('reguler');
            $table->string('size', 10)->nullable();
            $table->unsignedInteger('quantity');
            $table->bigInteger('unit_price')->nullable();
            $table->bigInteger('subtotal')->nullable();
            $table->string('customer_name', 150);
            $table->string('pic_name', 100)->nullable();
            $table->date('order_date');
            $table->date('deadline');
            $table->date('completion_date');
            $table->string('status', 20)->default('selesai');
            $table->bigInteger('down_payment')->default(0);
            $table->bigInteger('total_payment')->default(0);
            $table->bigInteger('remaining_payment')->default(0);
            $table->smallInteger('order_year');
            $table->smallInteger('order_month');
            $table->integer('durasi_pengerjaan');
            $table->integer('delay_days');
            $table->string('status_ketepatan', 15);
            $table->string('tipe_customer', 10);
            $table->bigInteger('items_total')->nullable();
            $table->unsignedInteger('total_qty');
            $table->bigInteger('selisih')->nullable();
            $table->boolean('is_match')->default(false);
            $table->timestamps();

            $table->index(['origin', 'order_year', 'order_month']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('dataset_items');
    }
};
