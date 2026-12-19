<?php

namespace Database\Seeders;

use App\Models\Color;
use App\Models\Material;
use App\Models\Product;
use App\Models\SiteSetting;
use App\Models\SizeChart;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

class MasterDataSeeder extends Seeder
{
    public function run(): void
    {
        $jsonPath = database_path('seeders/data/products.json');
        $data = json_decode(File::get($jsonPath), true, 512, JSON_THROW_ON_ERROR);

        $sizeChartsData = $data['size_charts'] ?? [];

        $categories = [
            'ALMAMATER' => 'Seragam & Almamater',
            'SERAGAM' => 'Seragam & Almamater',
            'PDH' => 'Seragam & Almamater',
            'PDL' => 'Seragam & Almamater',
            'VEST' => 'Seragam & Almamater',
            'WORK_TSHIRT' => 'Seragam & Almamater',
            'CATTLEPACK' => 'Seragam & Almamater',
            'KAOS' => 'Kaos & Polo',
            'POLO' => 'Kaos & Polo',
            'JAKET' => 'Jaket',
            'JERSEY' => 'Jersey',
            'LANYARD' => 'Merchandise',
            'ID_CARD' => 'Merchandise',
        ];

        $descriptions = [
            'KAOS' => 'Kaos custom dengan pilihan bahan cotton berkualitas untuk acara, komunitas, dan seragam santai.',
            'POLO' => 'Kaos kerah (polo shirt) rapi dan nyaman untuk kebutuhan kantor, event, maupun seragam tim.',
            'JAKET' => 'Jaket custom dengan jahitan kuat untuk komunitas, organisasi, dan keperluan outdoor.',
            'JERSEY' => 'Jersey olahraga printing/custom dengan bahan dryfit ringan dan adem.',
            'PDH' => 'Pakaian Dinas Harian (PDH) rapi dan nyaman untuk organisasi, kampus, dan instansi.',
            'PDL' => 'Pakaian Dinas Lapangan (PDL) tangguh dan fungsional untuk aktivitas lapangan.',
            'VEST' => 'Rompi (vest) custom untuk panitia, komunitas, maupun seragam kerja lapangan.',
            'SERAGAM' => 'Seragam kerja dan kemeja kantor custom sesuai identitas instansi atau perusahaan.',
            'ALMAMATER' => 'Jas almamater dan blazer custom dengan pola rapi untuk sekolah, kampus, dan organisasi.',
            'CATTLEPACK' => 'Wearpack / cattlepack safety custom untuk kebutuhan proyek dan industri.',
            'WORK_TSHIRT' => 'Work T-Shirt berbahan kuat dan nyaman untuk seragam kerja harian.',
            'LANYARD' => 'Tali ID card (lanyard) custom printing untuk acara, kantor, dan panitia.',
            'ID_CARD' => 'Kartu identitas (ID card) custom untuk karyawan, peserta acara, maupun organisasi.',
        ];

        $images = [
            'JAKET' => '/katalog/jaket-bomber.jpg',
            'JERSEY' => '/katalog/jersey-dry-fit.jpg',
            'SERAGAM' => '/katalog/kemeja-corduroy.jpg',
            'PDH' => '/katalog/pdh-reguler.jpg',
            'PDL' => '/katalog/pdh-2-in-1.jpg',
            'POLO' => '/katalog/polo-long-sleeve.jpg',
            'WORK_TSHIRT' => '/katalog/work-tshirt.jpg',
        ];

        $variantsMap = [
            'JAKET' => ['Jaket Bomber', 'Jaket Corduroy', 'Jaket Corduroy Reguler', 'Jaket Drill'],
            'PDH' => ['PDH Reguler', 'PDH 2 in 1', 'PDH Motif'],
            'POLO' => ['Polo Short Sleeve', 'Polo Long Sleeve'],
        ];

        $productsList = $data['products'] ?? [];

        // Tambahkan AMERICAN_DRILL ke PDH dan buat entri terpisah untuk PDL, VEST, POLO, WORK_TSHIRT
        $pdhMaterials = [];
        $pdhSizes = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'XXXXL'];
        foreach ($productsList as &$item) {
            if ($item['code'] === 'PDH') {
                $item['name'] = 'PDH';
                $item['materials'][] = ['code' => 'AMERICAN_DRILL', 'name' => 'American Drill'];
                $pdhMaterials = $item['materials'];
                $pdhSizes = $item['allowed_sizes'] ?? $pdhSizes;
            }
        }
        unset($item);

        $extraProducts = [
            [
                'code' => 'PDL',
                'name' => 'PDL',
                'size_mode' => 'chart',
                'size_chart' => 'KEMEJA_PDH',
                'allowed_sizes' => $pdhSizes,
                'materials' => $pdhMaterials,
            ],
            [
                'code' => 'VEST',
                'name' => 'Vest',
                'size_mode' => 'chart',
                'size_chart' => 'KEMEJA_PDH',
                'allowed_sizes' => $pdhSizes,
                'materials' => $pdhMaterials,
            ],
            [
                'code' => 'POLO',
                'name' => 'Polo',
                'size_mode' => 'chart',
                'size_chart' => null,
                'allowed_sizes' => ['S', 'M', 'L', 'XL', 'XXL'],
                'materials' => [
                    ['code' => 'COTTON_COMBED', 'name' => 'Cotton Combed'],
                ],
            ],
            [
                'code' => 'WORK_TSHIRT',
                'name' => 'Work T-Shirt',
                'size_mode' => 'chart',
                'size_chart' => null,
                'allowed_sizes' => ['S', 'M', 'L', 'XL', 'XXL'],
                'materials' => [
                    ['code' => 'NAGATA', 'name' => 'Nagata Japan'],
                ],
            ],
        ];

        $allProducts = array_merge($productsList, $extraProducts);

        DB::transaction(function () use ($allProducts, $sizeChartsData, $categories, $descriptions, $images, $variantsMap) {
            foreach ($allProducts as $item) {
                $code = $item['code'];
                $payload = [
                    'name' => $item['name'],
                    'category' => $categories[$code] ?? 'Lainnya',
                    'size_mode' => $item['size_mode'] ?? 'chart',
                    'description' => $descriptions[$code] ?? null,
                    'is_active' => true,
                ];
                if (isset($images[$code])) {
                    $payload['image_path'] = $images[$code];
                }
                if (isset($variantsMap[$code])) {
                    $payload['variants'] = $variantsMap[$code];
                }
                $product = Product::updateOrCreate(
                    ['code' => $code],
                    $payload
                );

                // Bahan produk
                $materialIds = [];
                foreach ($item['materials'] ?? [] as $mat) {
                    $material = Material::updateOrCreate(
                        ['code' => $mat['code']],
                        ['name' => $mat['name']]
                    );
                    $materialIds[] = $material->id;
                }
                $product->materials()->sync($materialIds);

                // Size chart produk
                $chartKey = $item['size_chart'] ?? null;
                $chartRows = $chartKey && isset($sizeChartsData[$chartKey]['baris'])
                    ? $sizeChartsData[$chartKey]['baris']
                    : [];

                $allowedSizes = $item['allowed_sizes'] ?? [];
                $product->sizeCharts()->whereNotIn('size_code', $allowedSizes)->delete();

                foreach (array_values($allowedSizes) as $index => $sizeCode) {
                    $dimensions = $chartRows[$sizeCode] ?? null;
                    SizeChart::updateOrCreate(
                        [
                            'product_id' => $product->id,
                            'size_code' => $sizeCode,
                        ],
                        [
                            'sort_order' => $index + 1,
                            'width_cm' => is_array($dimensions) && isset($dimensions[0]) ? $dimensions[0] : null,
                            'length_cm' => is_array($dimensions) && isset($dimensions[1]) ? $dimensions[1] : null,
                        ]
                    );
                }
            }

            // Warna resmi dari katalog (Cotton Combed BCI Supersoft + warna umum konveksi)
            $commonColors = [
                '01 - White Bluish',
                '02 - White Netral',
                '03 - Black NT',
                '04 - Navy',
                '05 - Red',
                '06 - Heart Red',
                '07 - Burgundy',
                '08 - Brick Red',
                '10 - Olive',
                '12 - Lilac NT',
                '13 - Peach',
                '14 - Misty 71',
                '15 - Dark Grey',
                '16 - Baby Yellow',
                '17 - Lemon',
                '19 - Brown',
                '20 - Beige',
                '21 - Bleached Aqua',
                '22 - Turquoise',
                '24 - Baby Pink',
                '26 - Orange',
                '27 - Coffee',
                '29 - Benhur',
                '30 - Tosca',
                '31 - Fuji Green',
                '32 - Dark Purple',
                '33 - Indigo Blue',
                '35 - Fanta',
                '36 - Dusty Pink',
                '44 - Grey',
                '49 - Green Olive',
                '51 - Pastel Green',
                '55 - Sand',
                '67 - Ocean Blue',
                '69 - Deep Blue',
                '77 - Teal Blue',
                '81 - Viva Magenta',
                '83 - Forest Green',
                '88 - Cinnamon',
                '90 - Royal Benhur',
                '92 - Sky Blue',
                '95 - Lime',
                '96 - Cream',
                '97 - Khaky',
                '98 - Milk Tea',
                '99 - Dessert Taupe',
                '102 - Red F-1',
                'Green Sage',
                'Military Green',
                'Hitam',
                'Putih',
                'Navy',
                'Biru Benhur',
                'Biru Muda',
                'Merah Maroon',
                'Merah Cabe',
                'Hijau Army',
                'Hijau Tosca',
                'Abu Misty',
                'Abu Tua',
                'Krem / Khaki',
                'Coklat Kopi',
                'Kuning Kunyit',
                'Oranye',
                'Ungu',
            ];

            foreach ($commonColors as $colorName) {
                Color::firstOrCreate(['name' => $colorName]);
            }

            // Pengaturan situs (data DUMMY sementara, dapat diubah admin lewat API)
            $siteSettings = [
                'business_name' => '99 Cloth Konveksi',
                'tagline' => '[DUMMY] Konveksi Custom Seragam, Kaos, Jaket & Merchandise Berkualitas',
                'address' => '[DUMMY] Jl. Contoh Industri No. 99, Indonesia',
                'opening_hours' => '[DUMMY] Senin - Sabtu, 08.00 - 17.00 WIB',
                'whatsapp' => '6281804259638',
                'email' => '[DUMMY] halo@99cloth.local',
                'about' => '[DUMMY] 99 Cloth melayani pemesanan konveksi custom untuk instansi, perusahaan, kampus, dan komunitas.',
                'order_flow' => '[DUMMY] 1. Konsultasi & pilih spesifikasi -> 2. Bayar DP -> 3. Desain & ACC -> 4. Produksi -> 5. Pelunasan & ambil/kirim.',
            ];

            foreach ($siteSettings as $key => $value) {
                SiteSetting::updateOrCreate(
                    ['key' => $key],
                    ['value' => $value]
                );
            }
        });
    }
}
