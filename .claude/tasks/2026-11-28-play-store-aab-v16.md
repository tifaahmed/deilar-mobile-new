# Play Store build 16 / 2.2.10

## المطلوب (حرفياً)
"create build google store"

## القرارات
- 15 / 2.2.9 -> 16 / 2.2.10. الرفع يدوي من Play Console (المستخدم). release notes ar+en (<= 450 حرف) جنب الـ AAB.

## الأمر
export ANDROID_HOME=/home/tifaa/Android JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64; npm run android:sync && cd android && ./gradlew bundleRelease

## PROGRESS
- [x] رفع الإصدار + bundleRelease نجح
- [x] /mnt/c/Users/tifaa/Downloads/deilar-2.2.10-16.aab + release notes
- [ ] deploy الـ backend (قبل نشر النسخة) ثم الرفع على Play Console (على المستخدم)
