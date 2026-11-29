# 2026-11-28 — build
## المطلوب (حرفياً)
«اعمل build للمشروع»
## قرارات
APK تجريبي (debug) في Downloads. نسخة Google Play (AAB 18) بس لما المستخدم يطلبها.
## إعادة التشغيل
export ANDROID_HOME=/home/tifaa/Android JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64; npm run android:sync && cd android && ./gradlew assembleDebug
## PROGRESS
- [x] tsc OK، 401 اختبار، APK: Downloads/deilar-debug-20261128-1824.apk
