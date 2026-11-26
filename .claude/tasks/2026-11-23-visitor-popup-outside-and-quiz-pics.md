# new-visitor-popup closes on outside tap + remove 3 pics grid on quiz start
المطلوب: "#new-visitor-popup عايز لما ادوس برا يقفل ال بوب اب" + "/quiz/mcq/football remove this (grid of 3 images q1_messi, q2_worldcup_trophy, q3_salah, class grid grid-cols-3 gap-2 mb-5 empty:hidden)"
## PROGRESS
- [ ] find both
- [x] AccessModal: tap on backdrop closes (visitor/choose steps); QuizGame intro 3-pic grid + introImages removed
- [x] ShareUnlockButton now shown to guests too (opens sign-in) — user: "في حالة انه محتاج استنى لتاني يوم اظهر زرار عشان اشارك اللعبه" (test for signed-out being updated)
## جديد: "في كل البوب اب اللي ذكرتهم خلي لو هكتب في خانة البوب اب تزق فوق عشان الكيبورد بتقف على الخانة أو على زرار الإرسال"
- popups: nearest/location, new-visitor (AccessModal), AddMember/AddChild forms, ... -> keyboard must push the card up
- [x] keyboardGuard: full-screen fixed popup layer gets bottom padding = keyboard height (+overflow auto) while a field inside is focused; test added (366 pass). Global, covers every popup.
