# Loyalty points details: "use points to buy membership" goes to the subscribe panel with discount applied
المطلوب (حرفياً): "من جوا صفحه التفاصيل الخاصه بنقاط الولاء فى الللعبه انا عايز لما ادوس على زرار استخدام نقاط الولاء عشان اشترى عضويه اتوجه للمكان جوا صفحه شراء العضويه واكون شايف الخصم متفعل تبع المحفظه والكارت مش مجرد يودينى على صفحه الكارت وكمان عايز على الزرار هناك يكون واضح هتاخد خصم قد ايه"
## PROGRESS
- [ ] find the button + SubscribePanel
- [ ] deep-link to subscribe panel with points/wallet pre-enabled
- [ ] show discount amount on the button
- [ ] test
- قرار المستخدم (2026-11-23): يضيف خصم النقاط والمحفظة في الباك إند على اشتراك العضوية + زرار النقاط يودّي لصفحة الدفع نفسها (section=pay) ويكتب قد إيه الخصم.
- خطة الباك: subscribe يقبل use_points/use_wallet؛ amount = الفلوس الحقيقية المتبقية؛ debit وقت الإنشاء؛ refund مرة واحدة لو الدفعة فشلت/اترفضت/اتلغت؛ لو الخصم غطّى كله تتفعّل فوراً. clients بس بيعرضوا.
- [x] BACKEND done: migration 2026_11_23_100000, MembershipDiscounts, StartSubscription.discounted, POST /membership/quote, subscribe use_points/use_wallet; tests MembershipDiscountsTest + WalletPaymentsTest pass. (points allowed even on lapsed card for membership — differs from shop rule)
- [x] APP: api quote + subscribe flags; PayPage toggles + discount shown + per-button amount; PointsGuide button -> /card/pay?points=1 with label showing discount; tests
