#!/bin/bash
set -e
cd /var/www/html
[ -f vendor/autoload.php ] || composer install --no-interaction --prefer-dist --optimize-autoloader
if [ -z "$APP_KEY" ] && [ -f .env ] && ! grep -q '^APP_KEY=base64:' .env; then
    php artisan key:generate --force
fi
if [ "$APP_ENV" = "production" ]; then
    php artisan optimize
else
    php artisan config:clear
    php artisan route:clear
    php artisan event:clear
fi
if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
    php artisan migrate --force --seed
fi
chown -R www-data:www-data storage bootstrap/cache || true
exec docker-php-entrypoint apache2-foreground
