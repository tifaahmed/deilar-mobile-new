# صوت ضغطة الزرار: كليك + هزة

## المطلوب (حرفياً)
"فى التطبيق صوت ضغطه الزرار عايزها كلكه مع هزه لكن انا بسمع صوت ضربه"

## PROGRESS
- [x] السبب: طبقة واطية في clickSound.ts كانت بتتسمع «ضربة»؛ ومفيش هزة، و AndroidManifest كان ناقصه VIBRATE
- [x] clickSound.ts: كليك قصير حاد + هزة 35ms؛ إذن VIBRATE في المانيفست؛ tsc + 19 تست عدّوا
- [ ] تجربة على موبايل: `npm run build && npx cap sync android` ثم build من Android Studio
- [x] المستخدم وافق على الإضافة

## رد المستخدم
"3- تمام ضيفها"
- [x] @capacitor/haptics@6 + vibrate() بيستخدمها على iOS + `cap update` أندرويد و iOS. سطرين Firebase في Podfile اتنقلوا جوه target (الـ sync كان بيمسحهم)
- [ ] على Mac: `npx cap sync ios` (pod install) + build؛ وأندرويد: build جديد
