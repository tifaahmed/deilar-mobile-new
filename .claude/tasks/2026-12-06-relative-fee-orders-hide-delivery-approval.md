# طلبات إضافة القريب: إخفاء التوصيل والموافقة (2026-12-06)

## المطلوب (كلام المستخدم حرفياً)
> فى جزئيه الطلبات الى بتوصل السيستم لما بيكون اضافه قريب ودفع الفلوس الخاصه بيه بيجيلى انى  اغير الحاله لتم التوصيل او انى اوافق او ارفض
> ده غلط
> اضافه الاقراب مفيش اصلا موضوع التوصيل فا اخفيه
> وموضوع الموافقه من طرفنا ادام دفع الفلوس فا هوا يعتبر متوافق عليه خلاص

## القرارات
- الشغل في الباك إند `../ibusiness_medical` (لوحة الأدمن: `resources/js/Pages/Admin/Order/*`، الموارد `app/Http/Resources/Admin/Order/*`).
- الطلب اللي `source = relative_fee` (`App\Support\RelativeFee::SOURCE`): من غير توصيل، ومن غير موافقة/رفض يدوي (الدفع المقبول = موافق عليه).
- إضافي فقط، من غير حذف بيانات.

## PROGRESS
- [x] تحديد الأماكن: OrderShowView (حالة التوصيل)، OrderForm (payment_status/delivery_status)، OrderListTable (عمود التوصيل + bulk-status)، OrderPaymentTab (قبول/رفض)
- [x] إضافة `is_relative_fee` / kind = `relative` في AdminOrderListResource و AdminOrderShowResource
- [x] إخفاء التوصيل (عمود، تاج، حقل، تحديث جماعي) لهذا النوع
- [x] إخفاء أزرار الموافقة/الرفض وتغيير الحالة اليدوي لهذا النوع
- [x] حماية في الباك (bulk فقط) (رفض تغيير delivery_status لطلب relative_fee)
- [x] اختبار AdminRelativeFeeOrderKindTest نجح (3 assertions) + vite build نجح؛ لسه ما اتعملش commit
