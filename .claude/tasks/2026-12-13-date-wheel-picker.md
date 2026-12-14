# Date fields as 3 spinning wheels (day / month / year)

## المطلوب (كلام المستخدم)
"خلى كل الخانات الى بتتمللى تاريخ فى التطبيق بالشكل ده 3 بكرات بيلفو" (صورة: iOS-style popup "Choose Date" بـ3 عجلات يوم/شهر/سنة، المحدد في شريط رمادي في النص).

## قرارات
- مكوّن واحد `WheelDatePicker` (popup + 3 عجلات scroll-snap) بيستبدل كل `<input type="date">` وبيستبدل شكل `DobPicker` (الشبكات).
- الأماكن: FamilyCircle (تعديل فرد), AddChildForm, MyCardView (إصدار كارت), ProfileView عبر DobPicker.

## PROGRESS
- [x] WheelDatePicker + DobPicker يستخدمه
- [x] FamilyCircle / AddChildForm / MyCardView
- [x] اختبارات (dobPicker.test) + tsc
