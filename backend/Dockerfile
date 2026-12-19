# ==========================================
# Backend Container: Laravel 13 API (PHP-FPM + Nginx)
# ==========================================
FROM php:8.4-fpm-alpine

RUN apk add --no-cache \
    nginx \
    gettext \
    git \
    unzip \
    curl \
    libpng-dev \
    libjpeg-turbo-dev \
    freetype-dev \
    libwebp-dev \
    libzip-dev \
    icu-dev \
    oniguruma-dev \
    sqlite-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp \
    && docker-php-ext-install -j$(nproc) \
        pdo_mysql \
        pdo_sqlite \
        mbstring \
        exif \
        pcntl \
        bcmath \
        gd \
        zip \
        intl \
        opcache \
    && rm -rf /var/cache/apk/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/backend

# Install Composer dependencies first for layer caching
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --no-interaction --prefer-dist

# Copy Laravel application files
COPY . ./
RUN composer dump-autoload --optimize --no-dev

# Configure Nginx & entrypoint
COPY docker/nginx.conf /etc/nginx/http.d/default.conf.template
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/entrypoint.sh \
    && chmod +x /usr/local/bin/entrypoint.sh \
    && mkdir -p /run/nginx storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs storage/app/public bootstrap/cache \
    && chown -R www-data:www-data storage bootstrap/cache

# PHP upload limits (multiple 5MB design/production photos)
RUN printf "upload_max_filesize=10M\npost_max_size=32M\nmemory_limit=256M\n" > /usr/local/etc/php/conf.d/99cloth.ini

ENV PORT=8000

EXPOSE 8000

CMD ["/usr/local/bin/entrypoint.sh"]
