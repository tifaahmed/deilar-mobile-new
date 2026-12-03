# Promo codes: link to a sales rep + figures count only collected & delivered (2026-12-01)

## Request (verbatim)
> ويفترض انى اقدر اربط البرومو كود ب سالس محدد
> الفلوس الى ذكرتها لازم تكون دخلت جيبنا خلاص وحاجتها اتسلم سواء كرت او عضويه او منتجات

## Constraints
- Additive only; backend owns rules; tests on a throwaway DB; local DB migration needs owner OK + backup.
- See 2026-12-01-promo-codes.md

## PROGRESS
- [x] Explore sales reps and order delivery statuses

## Added mid-task (verbatim)
> ولو الخصم شامل شحن يبقى رقم الشحن يتسجل معانا
- [x] Backend: sales_id on codes, completed = paid+delivered, delivery charge + delivery discount + collected, CSV, contract; PromoCodeTest 10/10 (test DB); assets build
- [x] Owner said «اعمل انت» (2026-12-01): local DB backed up (/home/tifaa/db-backups/ibusiness_medical_card_20261115-before-promo-sales-20261201-161857.sql.gz, 110/110 tables) and migrated
- [ ] Owner: try on screen and confirm; nothing committed

## «طيب خلى ده اوضح» (Where it works)
- [x] Code form: «All products» / «Specific products only» choice; lists only for specific; empty specific blocked; assets built

## Limit counts only completed uses (verbatim)
> انا عايز ان يتسجل ان الكود تماما تم استخدامه فى حاله التنفيذ للنهايه ... بيعد فقط الى كملت للنهايه ... لو ... ارتبط ب 10 طلبات منتهتش وبعد كده الناس دفعت ... خلي ال 10 ياخدو الخصم ... بعد اول واحد هيكمل الطلب بتاعه مفيش طلبات جديده هتشتغل بنفس البرومو
- [x] usage_limit + per_user_limit count completed (paid+delivered) only; open orders keep their discount; contract; PromoCodeTest 10/10; assets built
