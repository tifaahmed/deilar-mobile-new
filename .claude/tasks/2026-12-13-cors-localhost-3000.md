# CORS: localhost:3000 -> 127.0.0.1:8004 blocked
المطلوب (المستخدم): خطأ CORS على phone-check و otp من http://localhost:3000 للباك http://127.0.0.1:8004.
القرار: إضافة localhost:3000 لـ CORS_ALLOWED_ORIGINS في .env المحلي للباك (ibusiness_medical، ملف مش متتبّع في git) من غير تغيير كود.
## PROGRESS
- [x] السبب: config/cors.php الافتراضي فيه 4174 بس
- [x] إضافة CORS_ALLOWED_ORIGINS في ibusiness_medical/.env + اختبار preflight بـ curl
