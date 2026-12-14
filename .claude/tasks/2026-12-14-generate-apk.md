# 2026-12-14 — طلع apk
## المطلوب (حرفياً)
«طلع apk»
## قرارات
release APK من الكود الحالي (main، نضيف)، يتنسخ في /mnt/c/Users/tifaa/Downloads من غير الكتابة فوق ملف موجود (اسم بنسخة/تاريخ). ما بنغيّرش versionCode.
## إعادة التشغيل
export ANDROID_HOME=/home/tifaa/Android JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64; npm run android:sync && cd android && ./gradlew assembleRelease
## PROGRESS
- [x] build (BUILD SUCCESSFUL)
- [x] copied: deilar-2.2.14-20.apk
