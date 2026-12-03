# «Your rank among friends» (2026-12-01)

## Request (verbatim)
> http://localhost:3000/quiz  عايز جزئيه ترتيبك فى وسط صحابك بحيث يدخل على التليفون يجيب كل ارقام التليفونات  ولو ى حد فى التطبيق بيلعب  يظهر فى القايمه الخاصه فى ترتيبك فى وسط صحابك وتقدر تعيد السحب براحتك او تحط شخص بعينه عن طريق تليفونه وتشوف الترتيب بتاعك معاه

## Decisions
- Contacts: only phone NUMBERS are sent, never names; the backend stores none. Names stay on the phone. Consent text before the permission.
- Signed-in only, capped and throttled.

## PROGRESS
- [x] Backend POST /loyalty/friends + QuizFriendsTest; app /quiz/friends (typed numbers, Chrome Android contact picker, native reader ready); contract; app 435/435, backend 4/4
- [x] Owner installed @capacitor-community/contacts@6.1.1 + cap update android; READ+WRITE_CONTACTS (plugin needs both) + iOS NSContactsUsageDescription; Java compile ok
- [ ] iOS: `npx cap update ios` on a Mac; build APK; try on a phone
- [ ] Owner: privacy policy line + Play Data safety (contacts) before release; confirm on screen
