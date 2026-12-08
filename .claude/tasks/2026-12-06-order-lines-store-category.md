# اسم المتجر والقسم لكل منتج في طلب المنتجات (2026-12-06)

## المطلوب (حرفياً)
> لو طلب منتجات انا عايز اشوف اسم المتجر والقسم الخاص بالمنتج

## القرارات
- الشغل في `../ibusiness_medical`: `AdminOrderShowResource` (سطور المنتجات) + `Show/OrderShowView.vue`. إضافي بس.

## PROGRESS
- [x] استكشاف: المتجر = store_name على السطر أو product.store.title، القسم = product.productType.name
- [x] اتضافوا في AdminOrderProductResource + شارات تحت اسم المنتج في OrderShowView
- [x] vite build نجح؛ مفيش اختبار ولا تجربة في المتصفح؛ لسه ما اتعملش commit
