# التحويل يتم فوراً من غير موافقة المستلم
## المطلوب (حرفياً)
"ابعت طلب التحويل  مش عايز طلب يتوافق عليه ابعت على طول"
## القرارات
- يغيّر قاعدة العقد §13 (النقل كان بيستنى قبول المستلم). القاعدة في ../ibusiness_medical أولاً، وبعدها التطبيق + تحديث نص العقد.
## PROGRESS
- [~] قراءة MemberTransfers::request / accept
- [x] backend MemberTransfers::request بيسوّي التحويل فوراً (يستدعي accept) + TransferController try/catch + MemberTransfersTest اتكتب من جديد (open() كان ناقصه مفاتيح points/wallet)
- [x] app: زرار «ابعت دلوقتي»، رسالة «اتبعت على طول»، نص PointsSharing، refreshLoyalty بعد الإرسال؛ العقد اتحدّث في 4 ملفات (CLAUDE.md/AGENTS.md)
- [!] السبب الحقيقي لـ "مقدرناش ننفّذ الطلب": قاعدة بيانات التطوير ناقصها migrations (2026_11_21_110000_add_transfer_fee = عمود fee في wallet_transfers + 3 تانيين Pending). لازم `php artisan migrate` (بإذن المستخدم + نسخة احتياطية)
