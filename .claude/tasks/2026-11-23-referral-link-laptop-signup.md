# رابط الرفيرال من لابتوب يوجّه للتسجيل الجديد والكود جاهز في الخانة
## المطلوب (حرفياً)
"يفترض رابط الرفيرال الى هيتبعت للناس عن طريق الرابط لو فتحه من لابتوب وجهه على طول على التسجيل الجديد وفى الفورم الى قدامه يكون موجود بالفعل رابط الرفيرال كود فى الخانه"
## PROGRESS
- [~] قراءة route /r/{number} + فورم التسجيل
- [x] ReferralLinkController: غير-Android → /{locale}/login (فورم الهاتف = التسجيل). MemberAuthController: referralCode prop + بيحفظ الكود المكتوب. member-login.tsx: خانة referral متعبية. lang ar/en. tests: MemberReferralTest (11 نجحوا، فاضل 1 مالوش علاقة: assetlinks 404 لأن DEILAR_ANDROID_SHA256 متظبط). محتاج npm run build على السيرفر.
