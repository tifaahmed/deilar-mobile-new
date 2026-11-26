# Generate APK 2026-11-21
## المطلوب (حرفياً)
"generate apk"
## القرارات
- debug APK باسم بتاريخ ووقت جديد من غير كتابة فوق القديم، الوجهة /mnt/c/Users/tifaa/Downloads (زي المرات اللي فاتت).
## الأوامر
export ANDROID_HOME=/home/tifaa/Android JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64; npm run android:sync && cd android && ./gradlew assembleDebug
## PROGRESS
- [x] build نجح، اتنسخ لـ deilar-debug-20261121-1706.apk
