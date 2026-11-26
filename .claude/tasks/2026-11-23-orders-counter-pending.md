# عداد الطلبات: يعد اللي لسه pending في التوصيل بس (مش الملغي)
## المطلوب (حرفياً)
"فى قايمه الطلبات ليه العداد بيعد الطلبات الى اتعملها كنسل انا عايز العداد للطلبات الى هيا لسه pending  من ناحيه التوصيل"
## PROGRESS
- [~] البحث عن العداد
- [x] Header badge دلوقتي بيعد deliveryValue==pending ومش canceled/refunded (isAwaitingDelivery في utils/orders.ts) + test ordersBadge. ملحوظة: العداد من نسخة الطلب المحفوظة على الموبايل وبتتحدث لما الطلب يتفتح.
