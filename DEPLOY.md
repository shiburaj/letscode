# LetsCode — Deployment & Judge0 Setup Guide

This guide covers:
1. Setting up the **Judge0** code execution server (including fixing the `/box/script.py` `isolate` sandbox error on modern Linux).
2. Deploying the **LetsCode** Laravel + React (Inertia) application on either **Linux (Nginx + Supervisor)** or **Windows (Laragon)**.

---

## Part 1: Setting Up the Judge0 Server (Ubuntu / Debian)

Judge0 runs untrusted student code inside Linux sandboxes (`isolate`). We recommend running Judge0 on a dedicated Linux VM or server on your LAN (for example, `172.16.3.21`).

### 1.1 Configure cgroups v1 (Required for Judge0 v1.13.1)
Modern Linux distributions (Ubuntu 22.04+, Debian 11+) use **cgroups v2** by default, which causes Judge0 v1.13.1's `isolate` sandbox to fail with:
`No such file or directory @ rb_sysopen - /box/script.py`

Enable cgroups v1 on the Judge0 host before starting containers:

```bash
sudo nano /etc/default/grub
```

Update `GRUB_CMDLINE_LINUX` (preserve any existing flags):
```text
GRUB_CMDLINE_LINUX="systemd.unified_cgroup_hierarchy=0"
```

Apply and reboot:
```bash
sudo update-grub
sudo reboot
```

> **Proxmox / LXC note:** If Judge0 runs inside an LXC container instead of a full VM, the container must be **privileged** with nesting enabled, or `isolate` will fail with permission errors. A standard KVM/VMware/Hyper-V Linux VM is strongly recommended.

### 1.2 Install Docker & Docker Compose
```bash
sudo apt update
sudo apt install -y ca-certificates curl gnupg unzip
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
# Log out and back in (or run `newgrp docker`)
```

### 1.3 Download & Configure Judge0 (v1.13.1)
```bash
mkdir -p /opt/judge0 && cd /opt/judge0
wget https://github.com/judge0/judge0/releases/download/v1.13.1/judge0-v1.13.1.zip
unzip judge0-v1.13.1.zip
cd judge0-v1.13.1
```

Edit `judge0.conf` and set strong passwords for Redis and PostgreSQL:
```bash
nano judge0.conf
```
Set at minimum:
```env
REDIS_PASSWORD=ChooseAStrongRedisPassword
POSTGRES_PASSWORD=ChooseAStrongPostgresPassword
```

Verify `docker-compose.yml` has `privileged: true` on both `server` and `workers` services (included by default in Judge0's compose file, required by `isolate`).

### 1.4 Start Judge0
Start the database and Redis first, wait a few seconds, then start `server` and `workers`:

```bash
docker compose up -d db redis
sleep 10
docker compose up -d
```

Check container status and logs:
```bash
docker compose ps
docker compose logs -f workers
```

### 1.5 Verify Judge0 Execution
Test from the Judge0 host (or from your LetsCode server replacing `127.0.0.1` with `172.16.3.21`):

```bash
curl http://127.0.0.1:2358/about
```

Run a real Python execution test:
```bash
curl -X POST "http://127.0.0.1:2358/submissions?base64_encoded=false&wait=true" \
  -H "Content-Type: application/json" \
  -d '{"source_code":"print(42)","language_id":71}'
```

Expected response: `"status":{"id":3,"description":"Accepted"}` and `"stdout":"42\n"`.

### 1.6 Network & Security
- **Do not expose port `2358` directly to the public internet.** Allow port `2358` only from the LetsCode application server IP via UFW/firewall:
  ```bash
  sudo ufw allow from <LETSCODE_SERVER_IP> to any port 2358 proto tcp
  ```
- Note that Judge0's `enable_network` defaults to `false`, preventing student code from making outbound network requests.

---

## Part 2: Deploying LetsCode with Docker Compose (Recommended)

This repository includes [Dockerfile](Dockerfile) and [docker-compose.yml](docker-compose.yml) with four services:
- `nginx`: Serves static Vite assets and proxies PHP requests to `app` (exposed on `APP_PORT`, default `8080`)
- `app`: PHP 8.4-FPM application container (automatically runs migrations, syncs Judge0 languages, and caches config on startup)
- `worker`: Dedicated Laravel queue worker (`php artisan queue:work`)
- `mysql`: MySQL 8.0 database with persistent volume

### Quick Start
1. Ensure `.env` exists and has `APP_KEY` and `JUDGE0_URL` set (generate a key with `php artisan key:generate --show` if needed):
   ```bash
   cp .env.example .env
   # Set APP_KEY=base64:... and JUDGE0_URL=http://172.16.3.21:2358 in .env
   ```
2. Build and start all containers:
   ```bash
   docker compose up -d --build
   ```
3. (Optional) Seed demo teacher/student accounts and sample coding tasks:
   ```bash
   docker compose exec app php artisan db:seed --force
   ```
4. Open `http://localhost:8080` (or your server IP on port `8080`).

---

## Part 3: Deploying LetsCode (Manual Linux Server)

### 2.1 Install Server Dependencies (Ubuntu 24.04 / 22.04)
- **PHP 8.3+** (with `php-cli`, `php-fpm`, `php-mysql`, `php-mbstring`, `php-xml`, `php-bcmath`, `php-curl`, `php-zip`)
- **Composer**
- **Node.js 20+** & **npm**
- **MySQL 8.0** (or MariaDB)
- **Nginx**
- **Supervisor** (to keep `php artisan queue:work` running)

```bash
sudo apt update
sudo apt install -y nginx mysql-server supervisor git unzip curl \
  php8.3-fpm php8.3-cli php8.3-mysql php8.3-mbstring php8.3-xml \
  php8.3-bcmath php8.3-curl php8.3-zip
```

### 2.2 Create Database
```sql
CREATE DATABASE letscode CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'letscode'@'localhost' IDENTIFIED BY 'StrongDbPassword!';
GRANT ALL PRIVILEGES ON letscode.* TO 'letscode'@'localhost';
FLUSH PRIVILEGES;
```

### 2.3 Deploy Application Code
```bash
sudo mkdir -p /var/www/letscode
cd /var/www/letscode
git clone <your-repo-url> .

composer install --no-dev --optimize-autoloader
npm ci
npm run build
```

### 2.4 Configure `.env`
```bash
cp .env.example .env
php artisan key:generate
```

Edit `.env` for production:
```env
APP_NAME=LetsCode
APP_ENV=production
APP_DEBUG=false
APP_URL=https://letscode.yourschool.edu

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=letscode
DB_USERNAME=letscode
DB_PASSWORD=StrongDbPassword!

SESSION_DRIVER=database
CACHE_STORE=database
QUEUE_CONNECTION=database

JUDGE0_URL=http://172.16.3.21:2358
JUDGE0_TIMEOUT=15
JUDGE0_MAX_BATCH_SIZE=20
```

### 2.5 Migrate, Sync Judge0 Languages & Cache Config
```bash
php artisan migrate --force
php artisan judge0:sync-languages

# Optional: seed demo teacher/student accounts & sample tasks (skip or change passwords in prod)
# php artisan db:seed --force

php artisan config:cache
php artisan route:cache
php artisan view:cache

sudo chown -R www-data:www-data storage bootstrap/cache
```

### 2.6 Nginx Configuration
Create `/etc/nginx/sites-available/letscode`:

```nginx
server {
    listen 80;
    server_name letscode.yourschool.edu;
    root /var/www/letscode/public;

    index index.php;
    charset utf-8;
    client_max_body_size 16M;

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location = /favicon.ico { access_log off; log_not_found off; }
    location = /robots.txt  { access_log off; log_not_found off; }

    error_page 404 /index.php;

    location ~ \.php$ {
        fastcgi_pass unix:/var/run/php/php8.3-fpm.sock;
        fastcgi_param SCRIPT_FILENAME $realpath_root$fastcgi_script_name;
        include fastcgi_params;
        fastcgi_hide_header X-Powered-By;
    }

    location ~ /\.(?!well-known).* {
        deny all;
    }
}
```

Enable and reload Nginx:
```bash
sudo ln -s /etc/nginx/sites-available/letscode /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```
*(Add HTTPS via `certbot --nginx` if exposed to students on external networks.)*

### 2.7 Queue Worker with Supervisor
LetsCode grades submissions asynchronously via `GradeSubmissionJob`. Keep the worker running with Supervisor.

Create `/etc/supervisor/conf.d/letscode-worker.conf`:
```ini
[program:letscode-worker]
process_name=%(program_name)s_%(process_num)02d
command=php /var/www/letscode/artisan queue:work database --sleep=2 --tries=2 --timeout=120
autostart=true
autorestart=true
stopasgroup=true
killasgroup=true
user=www-data
numprocs=2
redirect_stderr=true
stdout_logfile=/var/www/letscode/storage/logs/worker.log
stopwaitsecs=130
```

Start the workers:
```bash
sudo supervisorctl reread
sudo supervisorctl update
sudo supervisorctl start letscode-worker:*
sudo supervisorctl status
```

---

## Part 4: Deploying on Windows / Laragon (LAN Setup)

If hosting directly from your Windows Laragon machine (`C:\laragon\www\letscode`):

1. **Web Root:** Laragon auto-maps `C:\laragon\www\letscode\public` to `http://letscode.test` (enable **Auto virtual hosts** in Laragon preferences). For LAN access by students, use the machine's LAN IP or configure an Apache/Nginx site listening on port `80` with `APP_URL=http://<YOUR_LAN_IP>`.
2. **Build Assets:**
   ```powershell
   npm.cmd run build
   ```
3. **Database & Languages:**
   ```powershell
   php artisan migrate
   php artisan judge0:sync-languages
   php artisan db:seed
   ```
4. **Keep the Queue Worker Running:**
   Run in a dedicated terminal, or register it as a Windows service using **NSSM** / **Task Scheduler** (on startup):
   ```powershell
   php C:\laragon\www\letscode\artisan queue:work database --sleep=2 --tries=2 --timeout=120
   ```

---

## Part 5: Troubleshooting Checklist

| Symptom | Cause | Fix |
| :--- | :--- | :--- |
| `Judge0 Internal Error: No such file or directory @ rb_sysopen - /box/script.py` | Judge0 `isolate` sandbox failed (usually cgroups v2 or missing `privileged: true`). | Set `systemd.unified_cgroup_hierarchy=0` on the Judge0 Linux host, reboot, and ensure `privileged: true` in `docker-compose.yml`. |
| Submissions stay in **Queued** forever | Queue worker is not running. | Start `php artisan queue:work` (or check `supervisorctl status`). |
| `System Error` / Connection timed out | App server cannot reach `JUDGE0_URL`. | Verify `JUDGE0_URL` in `.env`, run `php artisan config:clear`, and test `curl http://172.16.3.21:2358/about`. |
| New Judge0 languages not appearing | Language table not synced. | Run `php artisan judge0:sync-languages`. |
| `419 Page Expired` or login redirects/logs out behind Cloudflare Tunnel | Proxy `X-Forwarded-Proto` / `APP_URL` mismatch or stale config cache. | Ensure the latest code (`trustProxies(at: '*')`) is deployed, set `APP_URL=https://your-tunnel-domain` and `SESSION_DOMAIN=null` in `.env`, and run `php artisan config:clear && php artisan config:cache` (or `docker compose up -d --build`). |
