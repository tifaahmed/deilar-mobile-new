# Play Store build 15 / 2.2.9
## المطلوب (حرفياً)
"اعمل build  ارفعه على google store"
## القرارات
- 14/2.2.8 اتبنى 11-17 والكود اتغير بعده → 15 / 2.2.9. مفيش API رفع على الجهاز → الرفع يدوي من Play Console (المستخدم).
## الأمر
export ANDROID_HOME=/home/tifaa/Android JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64; npm run android:sync && cd android && ./gradlew bundleRelease
الناتج → /mnt/c/Users/tifaa/Downloads/deilar-2.2.9-15.aab
## PROGRESS
- [x] رفع versionCode 15 / versionName 2.2.9
- [x] sync + bundleRelease (نجح)
- [x] نسخ لـ Downloads
- [ ] الرفع على Play Console (على المستخدم)
- [x] release notes اتكتبت في Downloads\deilar-2.2.9-15-release-notes.txt + اتحفظت في الذاكرة كقاعدة
