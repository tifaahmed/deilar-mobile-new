# رابط /r/<رقم> من الموبايل يفتح التطبيق على تسجيل جديد ومعاه الكود؛ لابتوب = الموقع؛ مفيش تطبيق = المتجر ثم التسجيل بالكود
## المطلوب (حرفياً)
"http://localhost:8001/r/99999 انا عايز ده لو اتفتح من اندرويد او ايفون يفترض لو معاه التطبيق يفتح ويتوجه لمكان تسجيل جديد على طول ومحطوط الرفيرال كود  لكن لو اتفتح من لابتوب اتوجه على اللابتوب   ولو التطبيق مش متحمل يوجهنى للتطبيق واحمله وبعد ما احمله وافتحه اتوجه لمكان  انى اكون عضو جديد ومعايا الرفرال كود"
## PROGRESS
- [~] فحص: app referral utils, appUrlOpen, AndroidManifest, iOS, assetlinks/AASA
- [x] الموقع: /r/<code> لموبايل (Android/iPhone) بيعرض صفحة referral-open بتحاول تفتح التطبيق (intent:// / deilar://r/) وبعدها المتجر؛ لابتوب → /login والكود جاهز. تجاري: MemberReferralTest (الفشل الوحيد قديم: assetlinks)
- [x] التطبيق: scheme deilar:// (AndroidManifest + Info.plist)، parseReferralCode بيقرا deilar://r/<code>، announceReferral بيفتح تسجيل الزائر الجديد (AccessModal visitor) ومعاه بانر «كود الدعوة جاهز»، بيشتغل عند فتح الرابط وعند أول تشغيل بعد التثبيت (match بالـ IP)؛ test referralDeepLink (371 نجحوا)
- [!] محتاج: build جديد للتطبيق (scheme جديد)، Universal Links للـ iPhone محتاجة Apple (AASA + associated domains) فمش متعملة؛ iPhone بيعتمد على deilar:// ثم App Store
