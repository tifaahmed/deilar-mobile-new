# 2026-11-24 — شيل حد الـ 15 قريب

## المطلوب (حرفياً)
«فى محتوى التطبيق موضوع 15 فرد اتحول انك تقدر تدخل اى عدد من افراد اسرتك»
القرار (المستخدم اختار): شيل الحد من الباك إند والنصوص.

## PROGRESS
- [ ] الباك إند: MembershipPlan::MAX_RELATIVES / FamilyController / MembershipStatus / RelativeRules
- [ ] اختبارات الباك إند اللي بتفترض 15 (على قاعدة membership_test بس)
- [ ] التطبيق: AddChildForm, AddMemberForm, ProfileReminder, ProfileView, LegalPages (formal), api/membership.ts
- [ ] CLAUDE.md (التطبيق + الباك إند + الموقع) نص العقد: بند 7 و 9 و 24
- [ ] الموقع (deilar): نفس النصوص — لسه

## تحديث
- [x] الباك إند: MAX_RELATIVES=9999 (للبيلدات القديمة)، شيل check الحد في FamilyController، MembershipStatus فيه `unlimited: true`
- [x] اختبار TrialCardTest اتغيّر (السادس عشر بيتقبل) — شغال في الخلفية على membership_test
- [x] التطبيق: ProfileView / AddChildForm / LegalPages / ProfileReminder
- [x] نص العقد في CLAUDE.md (التطبيق + الموقع) و AGENTS.md (الموقع + الباك إند)
- [ ] الموقع: كود React (member-card-panel.tsx, profile-reminder.tsx) و lang/{ar,en}/about.php لسه فيها «15» و«بدون رسوم» — محتاج قرارك
## صفحة النتيجة
- [x] /quiz/mcq/<قسم>/result بتتحفظ في localStorage (`deilar_quiz_last_result`) فالريفرش يفضل عليها

## الكارت السوفت — «صالح إلى»
- [x] `CardGenerationService`: expiry_date بقى «صالح إلى 31/12/2027» (الصورة بيرسمها الباك إند)
- [ ] الكروت المخزّنة (cache) بتتجدد لما الأدمن يحفظ قالب السوفت (invalidateCachesFor) أو لما تاريخ العضو يتغير

## مستني الموافقة → مستني الدفع
- [x] FamilyCircle/ProfileView: «مستني الدفع»؛ AddChildForm/AddMemberForm: زرار «ضيف» ورسالة «اتضاف على كارتك»؛ اختبار addMemberForm اتحدّث
- [x] ArabicText (باك إند): التاريخ داخل نص عربي بيحافظ على ترتيبه (W4) عشان «صالح إلى 31/12/2027»
- [ ] الباك إند لسه بيبعت رسالة pending_relative للأدمن + بانرات (AdminAlerts) لقريب اتضاف قبل الدفع — محتاج قرار لو عايزها تتشال

## القريب على التجربة
- [x] باك إند: `/family/overview` بيرجع state / is_trial / expires_on لكل فرد
- [x] تطبيق: FamilyCircle — شارة «تجريبي»/«انتهى» + صندوق «لازم تدفع عشان يتفعّل بشكل كامل» + تاريخ الانتهاء + زرار «شوف الدفع» (→ ?section=pay)؛ اختبار familyTrialRelative
- [ ] الزرار بيودّي لصفحة دفع صاحب الكارت (اشتراك الكارت)؛ دفع 5/60 للقريب نفسه مش متاح وهو على التجربة (can_pay=false, reason=trial) — لو عايز طريقة تانية قولي

## قريب تابع يدفع لنفسه (5 / 60) + تصحيحات
- [x] باك إند: RelativeFeeController::refusalFor — القريب على كارت تجريبي يدفع لنفسه؛ Membership::paidItself() — القريب اللي دفع بيقف على تواريخه (state/isCurrent)
- [x] تطبيق: زرار «ادفع اشتراكك إنت» يمرّر لـ #relative-fee لو القريب هو المستخدم نفسه
- [x] عداد الطلبات في الهيدر: طلبات المنتجات بس (مش physical_card / relative_fee)
- [x] شلت «محتاجين موقعك» من نافذة اللوكيشن
- [x] شارة «عضو نشط» في الحساب بقت بتتبع الحالة الحقيقية (منتهي / تجريبي / نشط)؛ نفس الشيء في القائمة وصفحة الأسرة
- [ ] الموقع (deilar): نفس تصحيح «نشط» + «محتاجين موقعك» لو موجودين هناك — لسه
- [ ] تأكيد اختبار RelativeFeeTest الجديد على الباك إند

## الصوت
- [x] شلت أغنية قايمة الألعاب/الانترو (menu) — المزيكا بس أثناء اللعب بتاع القسم
- [x] `utils/audioGuard.ts` (في main.tsx): أي AudioContext بيتعمل في التطبيق بيتعمله suspend لما التطبيق يروح للخلفية / تبدّل تطبيق / الشاشة تتقفل، ومحدش يقدر يعمله resume وهو مخفي؛ بيرجع لما ترجع للتطبيق. اختبار audioGuard.test.ts
- [ ] تجربة على موبايل حقيقي (اندرويد/آيفون)
