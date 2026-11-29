# راهنمای جامع استقرار کانتینری تراز‌یاب (Docker & Production Deployment Guide)

این راهنما مراحل عملی استقرار سامانه تراز‌یاب با Docker و اتصال به **PostgreSQL 16** و **Redis 7** بر روی سرور لینوکسی (Ubuntu) را قدم‌به‌قدم شرح می‌دهد.

---

## ۱. ساختار فایل‌های دیپلوی ایجاد‌شده در پروژه

```text
wep application/
├── docker-compose.yml              # ارکستراسیون کامل کانتینرها (Postgres, Redis, Backend, Frontend)
├── .env.production.example         # الگوی متغیرهای محیطی پروداکشن با رمزهای ۲۵۶ بیتی
├── backend/
│   ├── Dockerfile                  # ایمیج چندمرحله‌ای بهینه نود ۲۲ با dumb-init
│   ├── .dockerignore
│   └── scripts/
│       ├── migrate-postgres.sh     # اسکریپت لینوکسی سوییچ خودکار پریزما به PostgreSQL و اجرای مایگریشن
│       └── migrate-postgres.bat    # اسکریپت ویندوزی سوییچ به PostgreSQL
└── frontend/
    ├── Dockerfile                  # ایمیج Next.js 15 در حالت Standalone فوق‌سبک
    └── .dockerignore
```

---

## ۲. مشخصات و منابع کانتینرها

- **PostgreSQL 16 Alpine**:
  - مدیریت داده‌های چندمستاجری (Multi-Tenant)
  - ذخیره‌سازی داده‌ها در Volume دائمی (`tarazyab_postgres_data`)
  - دارای Healthcheck بومی با `pg_isready`
- **Redis 7 Alpine**:
  - مدیریت کش، ریت‌لیمیت، صف‌های BullMQ و لیست سیاه توکن‌ها (`jti`)
  - دارای پسورد اختصاصی و ذخیره‌سازی دیسک `AOF`
- **Backend (Express + Prisma)**:
  - متصل به شبکه داخلی خصوصی (`tarazyab-internal`)
  - ارتباط با ردیس پروداکشن از طریق کلاینت هوشمند IORedis
  - دسترسی غیرمستقیم و مخفی پشت پروکسی کلاینت
- **Frontend (Next.js 15 Standalone)**:
  - پورت `3000` متصل به هاست
  - پروکسی امنیتی BFF جهت مخفی‌سازی کامل API بک‌اند

---

## ۳. مراحل راه‌اندازی روی سرور لینوکس (گام‌به‌گام)

### گام اول: آماده‌سازی سرور و داکر
```bash
# بروزرسانی و نصب داکر
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git ufw
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
```

### گام دوم: کانفیگ فایروال
```bash
sudo ufw allow 22/tcp    # پورت SSH
sudo ufw allow 80/tcp    # HTTP برای Nginx
sudo ufw allow 443/tcp   # HTTPS برای Nginx
sudo ufw enable
```

### گام سوم: تنظیم متغیرهای محیطی
در مسیر `wep application` فایل `.env` را بر اساس الگوی نمونه بسازید:
```bash
cp .env.production.example .env
nano .env
```
مقادیر رمز عبور دیتابیس، ردیس و کلیدهای رمزنگاری را تغییر دهید.

### گام چهارم: اجرای سرویس‌ها با داکر کامپوز
```bash
# ساخت ایمیج‌ها و اجرای کانتینرها در پس‌زمینه
docker compose up -d --build

# بررسی وضعیت سلامت سرویس‌ها
docker compose ps
```

### گام پنجم: اجرای مهاجرت دیتابیس پریزما به PostgreSQL
```bash
# اجرای اسکریپت مهاجرت داخل کانتینر بک‌اند
docker compose exec backend sh scripts/migrate-postgres.sh
```

### گام ششم: تنظیم معکوس پروکسی Nginx و SSL
نمونه کانفیگ دامنه برای هدایت ترافیک به پورت ۳۰۰۰:
```nginx
server {
    server_name app.tarazyab.ir;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
سپس گواهی SSL رایگان را با دستور زیر فعال کنید:
```bash
sudo certbot --nginx -d app.tarazyab.ir
```
