ADMIN = "platform.admin"
ATLAS = "profile.atlas"
DATABASE_REPORTS = "profile.database_reports"
SUPPORT = "messaging.support_queue"
USERS = "users.manage"
GROUP_WALLET_CHANGE = "groups.adjust_wallet"
GROUP_WALLET = "group.manage_wallet"

ADMIN_PERMISSIONS = (ADMIN, USERS, GROUP_WALLET_CHANGE, DATABASE_REPORTS)

# Keys are persisted on roles and exposed to clients. Keep existing keys stable.
PERMISSIONS = {
    "platform": {
        ATLAS: ("اطلس", "باز کردن اطلس از پروفایل و استفاده از رابط و سرویس اطلس."),
        DATABASE_REPORTS: ("گزارش دیتابیس", "مشاهدهٔ گزارش‌های Achilles و DQD از پروفایل."),
        SUPPORT: ("پیام‌های پشتیبانی", "مشاهده و پاسخ به تیکت‌ها، مدیریت وضعیت و مسئول تیکت، و ارجاع پیام به مدیریت."),
        GROUP_WALLET_CHANGE: ("تغییر موجودی کیف پول گروه", "مشاهده گردش اعتبار گروه‌ها و افزایش یا کاهش موجودی اشتراکی Beat Coin با ثبت دلیل."),
        USERS: ("مدیریت کاربران", "دسترسی به فهرست کاربران، جزئیات حساب، پروژه‌ها، بازبینی پیام‌ها، گردش اعتبار و رویدادهای حساب. تغییر نقش، وضعیت و موجودی حساب به مجوز مدیریت سامانه هم نیاز دارد."),
        "profile.projects": ("پروژه‌های من", "نمایش فهرست پروژه‌های شخصی و پیوند ادامه پروژه از پروفایل."),
        "profile.learning": ("آموزش", "نمایش بخش آموزش در پروفایل."),
        "profile.research_groups": ("گروه‌های پژوهشی", "مشاهده عضویت‌ها و مخاطبان آموزشی در گروه‌های پژوهشی خود."),
        ADMIN: ("مدیریت سامانه", "مدیریت نقش‌ها و ساختار گروه‌ها، دسترسی به پیام‌های مدیریت و عملیات مدیریتی پروژه‌ها. تغییر دسترسی حساب‌ها و اعتبار شخصی از پنل کاربران به مجوز مدیریت کاربران هم نیاز دارد."),
    },
    "group": {
        GROUP_WALLET: ("مدیریت برداشت از کیف پول گروه", "مشاهده اعضا و گردش اعتبار همان گروه و تعیین اجازه برداشت اعضا از موجودی اشتراکی."),
        "group.mentor": ("ارتباط با دانشجویان", "ارسال و دریافت پیام با دانشجویان تعیین‌شده در همان گروه."),
        "group.student": ("ارتباط با استاد", "ارسال و دریافت پیام با استاد تعیین‌شده در همان گروه."),
    },
}
