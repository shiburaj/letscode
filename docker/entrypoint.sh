#!/bin/sh
set -e

if [ -z "$APP_KEY" ]; then
    echo "ERROR: APP_KEY is not set. Generate one with 'php artisan key:generate --show' and set it in .env"
    exit 1
fi

chown -R www-data:www-data /var/www/html/storage /var/www/html/bootstrap/cache

# Wait for MySQL to accept connections
if [ -n "$DB_HOST" ]; then
    echo "Waiting for MySQL at ${DB_HOST}:${DB_PORT:-3306}..."
    until php -r "new PDO('mysql:host=' . getenv('DB_HOST') . ';port=' . (getenv('DB_PORT') ?: '3306') . ';dbname=' . getenv('DB_DATABASE'), getenv('DB_USERNAME'), getenv('DB_PASSWORD'));" 2>/dev/null; do
        sleep 2
    done
fi

if [ "$1" = "php-fpm" ]; then
    php artisan migrate --force
    php artisan admin:sync || true
    php artisan judge0:sync-languages || echo "Warning: Could not reach Judge0 at ${JUDGE0_URL} during startup."
    php artisan config:cache
    php artisan route:cache
    php artisan view:cache
    exec "$@"
fi

if [ "$1" = "php" ]; then
    echo "Waiting for database migrations before starting queue worker..."
    until php -r "\$pdo = new PDO('mysql:host=' . getenv('DB_HOST') . ';port=' . (getenv('DB_PORT') ?: '3306') . ';dbname=' . getenv('DB_DATABASE'), getenv('DB_USERNAME'), getenv('DB_PASSWORD')); \$pdo->query('SELECT 1 FROM jobs LIMIT 1');" 2>/dev/null; do
        sleep 2
    done
    exec su-exec www-data "$@"
fi

exec "$@"
