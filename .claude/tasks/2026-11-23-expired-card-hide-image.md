# إخفاء صورة الكارت لما الاشتراك ينتهي
## المطلوب (حرفياً)
"انا عايز الى بيستخدم العضو الى بيستخدم التطبيق او الموقع تختفى صورة الكارت لو معاد الانتهائ عدى ويظهر مكانه تم انتهاء فتره الاشتراك اضغط هنا لشراء عضويه ويتوجه انه يشترى عضويه"
## PROGRESS
- [x] تحديد أماكن عرض صورة الكارت (ProfileView)
- [x] التعديل في التطبيق: ProfileView بيستبدل الكارت بزرار أحمر لو status.expired، بيودّي لـ section=pay (tsc + 354 test نجحوا)
- [x] الموقع: member-account.tsx (CardPanel expired) + lang ar/en + id="subscribe" في member-card-panel.tsx (tsc نجح؛ لسه build للـ frontend على السيرفر)
