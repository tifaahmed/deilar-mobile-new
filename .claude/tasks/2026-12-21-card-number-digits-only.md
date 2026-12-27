# رقم العضوية أرقام فقط (الموبايل + الموقع + اللوحة)
«سواء الموبايل او الموقع او لوحه التحكم ... خانه العضو ... فقط ارقام مش مسموح بوضع اى حروف او علامات زى - او +. صوره الكارت بيظهر فيها مسافات ورموز زى 13-356 ولكن الحفظ فى الداتابيز او التعامل معاه بيكون من غير اى رموز. صلح ده وخصوصا الموبايل لان حد عرف يكتب - جوا الرقم وبنائا عليه البحث عنه باظ»

قرارات: القيم اللي فيها حروف (REG-, ~del, slugs, Ahmed1 القديمة) ما تتلمسش. تنظيف البيانات القديمة بأمر dry-run افتراضياً، ما يتشغلش على بيانات من غير إذن. من غير commit.

## PROGRESS
- [x] backend: CardNumber + middleware + mutators + rules + command + test
- [x] dashboard inputs (v-card-number)
- [x] app inputs (deilar-mobile-new)
- [x] website inputs (deilar)
- [x] verify: backend Unit (1 unrelated ImageShrinker BMP fail), vite build, app 445 tests, website tsc/eslint
- [ ] not opened in a browser / on a phone; not committed or deployed
- [ ] owner: on the server `php artisan cards:clean-numbers` then `--apply` after a mysqldump
