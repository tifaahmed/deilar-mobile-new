# Generate APK 2026-11-28

## المطلوب (حرفياً)
"create build"

## القرارات
- زي المرات اللي فاتت: debug APK باسم بتاريخ ووقت في Downloads من غير كتابة فوق القديم. (AAB لو المستخدم طلب.)

## الأوامر
export ANDROID_HOME=/home/tifaa/Android JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64; npm run android:sync && cd android && ./gradlew assembleDebug

## PROGRESS
- [x] build نجح (2.2.9 / 15, production API) → /mnt/c/Users/tifaa/Downloads/deilar-debug-20261128-1006.apk
- [ ] تجربة على موبايل
