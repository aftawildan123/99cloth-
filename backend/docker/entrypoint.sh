#!/bin/sh
set -e

export PORT="${PORT:-8000}"
envsubst '${PORT}' < /etc/nginx/http.d/default.conf.template > /etc/nginx/http.d/default.conf

cd /var/www/backend

mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs storage/app/public bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache

php artisan storage:link >/dev/null 2>&1 || true

if [ "${RUN_MIGRATIONS}" = "true" ]; then
  php artisan migrate --force
fi

if [ -n "${APP_KEY}" ]; then
  php artisan config:cache || true
  php artisan route:cache || true
fi

php-fpm -D
exec nginx -g "daemon off;"
