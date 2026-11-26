# Generate APK 2026-11-26

## المطلوب (حرفياً)
"generate apk"

## القرارات
- زي المرات اللي فاتت: debug APK باسم بتاريخ ووقت في /mnt/c/Users/tifaa/Downloads من غير كتابة فوق القديم.

## الأوامر
export ANDROID_HOME=/home/tifaa/Android JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64; npm run android:sync && cd android && ./gradlew assembleDebug

## PROGRESS
- [x] build نجح (versionCode 15 / 2.2.9)، API = card.deilar.com، اتنسخ لـ deilar-debug-20261126-1521.apk
- [ ] تجربة على موبايل
