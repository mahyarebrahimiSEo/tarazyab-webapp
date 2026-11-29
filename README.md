# وب‌اپلیکیشن جامع تراز‌یاب (TarazYab Web Application)

این پوشه شامل نسخه کامل، ماژولار و اجرایی وب‌اپلیکیشن **ترازیاب** است که مطابق با اسناد معماری (`data/web application plan/00..10`) و طرح‌های نهایی `Stitch` پیاده‌سازی شده است.

---

## ۱. اجرای سریع روی لوکال (One-Click Launcher)
برای اجرای هم‌زمان بک‌اند (پورت `4000`) و فرانت‌اند (پورت `3000`) کافی است روی فایل زیر دابل‌کلیک کنید:
- `run_webapp.bat`

اطلاعات کامل نام کاربری و رمز عبور تمامی نقش‌ها در فایل `DEMO_CREDENTIALS.md` قرار دارد.

---

## ۲. ساختار مهندسی تفکیک‌شده

```text
wep application/
├── run_webapp.bat                  # اجراکننده تک‌کلیک بک‌اند و فرانت‌اند روی localhost
├── DEMO_CREDENTIALS.md             # راهنمای نام کاربری و رمز عبور تمام پنل‌ها
├── package.json                    # اسکریپت‌های هماهنگ‌کننده بیلد و تایپ‌چک
├── backend/                        # سرور Express + TypeScript + Prisma (پورت داخلی 127.0.0.1:4000)
│   ├── prisma/
│   │   ├── schema.prisma           # ۱۷ مدل رابطه‌ای با تفکیک Tenant (موسسه)
│   │   └── seed.ts                 # داده‌های نمونه واقعی با هش Argon2id + Pepper
│   └── src/
│       ├── config/                 # تنظیمات محیطی، Prisma و Redis Adapter
│       ├── constants/              # دیکشنری خطاهای تک‌خطی فارسی (سند ۰۶)
│       ├── dtos/                   # اسکیماهای اعتبارسنجی Zod
│       ├── middlewares/            # Auth (HttpOnly JWT), RBAC + Hybrid, Rate Limiter, Error Handler
│       ├── queues/                 # لاگر Pino با Redaction و صف رویدادها
│       ├── utils/                  # Argon2id+Pepper، کد پیگیری #TRZ-XXXX، زمان تهران
│       └── modules/                # معماری ۳-لایه اجباری در هر دامنه:
│           ├── auth/               # auth.controller.ts | auth.service.ts | auth.property.ts
│           ├── onboarding/         # onboarding.controller.ts | .service.ts | .property.ts
│           ├── student/            # student.controller.ts | .service.ts | .property.ts
│           ├── consultant/         # consultant.controller.ts | .service.ts | .property.ts
│           ├── director/           # director.controller.ts | .service.ts | .property.ts
│           ├── super-admin/        # super-admin.controller.ts | .service.ts | .property.ts
│           └── curriculum/         # curriculum.controller.ts | .service.ts | .property.ts
└── frontend/                       # کلاینت Next.js 15 App Router + BFF Proxy (پورت 3000)
    ├── app/
    │   ├── api/v1/[...path]/       # پروکسی امنیتی BFF (مخفی‌سازی پورت 4000 و ارسال کوکی)
    │   ├── login/                  # ورود یکپارچه (رمز عبور + کد پیامکی OTP + پشتیبانی سریع)
    │   ├── onboarding/             # فرم شناخت اولیه ۶-محوره دانش‌آموز جدید
    │   ├── student/                # پنل دانش‌آموز (Optimistic UI، پومودورو Web Worker، تراز)
    │   ├── consultant/             # پنل مشاور (برنامه‌ریز ۷-روزه، ویس، ثبت‌نام مستقیم)
    │   ├── director/               # پنل مدیر موسسه با سوییچر هیبرید زنده
    │   └── super-admin/            # کنسول توسعه‌دهنده و سوپرادمین (اکسل، لاگ زنده، Impersonate)
    ├── components/                 # کامپوننت‌های مشترک، Workspace مشاور، مدال خطای دوستانه و تم
    ├── lib/                        # کلاینت API و موتور صوتی آفلاین Lofi/Rain
    └── public/                     # فونت‌های محلی Vazirmatn، لوگوها و pomodoro.worker.js
```

---

## ۳. دستورات توسعه و بررسی کیفیت
- تایپ‌چک کامل هر دو پروژه: `npm run typecheck`
- بیلد تولیدی هر دو پروژه: `npm run build`
- بازنشانی داده‌های آزمایشی: `npm run seed`
