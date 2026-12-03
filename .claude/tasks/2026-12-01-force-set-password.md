# Mandatory «set a password» popup after sign-in (2026-12-01)

## Request (verbatim)
> فى الحاله ديه بعد ما بيدخل خلاص بيظهرله خانه بوب اب انه يدخل رقم سري عشان المستقبل  ولازم يملاه
(case: member who holds a card and has no password)

## Decisions
- Mandatory (no «later»). App AND website. Staff accounts excluded; no-card members use the free-card form (already requires it).
- Backend already returns has_password / can_set_password / has_card — no backend change. Logout stays possible.
- Local DB migrations show Ran; local API answers 200.

## PROGRESS
- [x] App popup + test
- [x] Website popup + test

## Added mid-task (verbatim)
> بيجيلى رساله من جوجل ادخل رقم سرى ... لو تعرف تشلها ... اول ما ابتدى اكتب طلع البوب اب لوفق عشان يظهر زراير الارسال
> حط ليميت للرقم السري 12 بس
> الرقم السري ممكن يكون 4 عادى وموضوع رقم الكارت او رقم التليفون عادى شيلها من التحذير وشيل تحذير الرقم المتكرر
- [x] App popup, website popup, 4–12 rule (backend+web+app), no Google suggestion, popup rises while typing, contract
- [x] app 425/425 + tsc, website 5/5 + tsc + build, backend MemberPasswordTest 6/6 (test DB)
- [x] Contract item 28 in 3 projects
- [ ] Owner: try on screen/phone and confirm; nothing committed
