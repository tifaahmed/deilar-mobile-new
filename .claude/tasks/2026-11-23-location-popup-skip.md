# بوب اب اللوكيشن: زرار تخطّي + الضغط بره يقفله
## المطلوب (حرفياً)
"لما بفتح تطبيق الموبايل بيطلبب تفعيل اللوكاشن حط زرار تخطى ظاهر ديما وخليني لو دوس برا البوب اب يختفى عادى"
## PROGRESS
- [~] البحث عن البوب اب
- [x] LocationGate: التخطّي بقى شغال دايماً (حتى أثناء تحديد الموقع)، والضغط بره الكارت بيقفل، + src/test/locationGate.test.tsx (356 نجحوا)
## متابعة (2026-11-23): "http://localhost:3000/#nearest-popup ليه البوب اب مش ظاهر فيه زرار تخطى وليه لما بدوس برا مش بيقفل"
- السبب: الإصلاح السابق كان على LocationGate بس؛ NearestPrompt (nearest-popup) ما اتلمسش.
- [x] NearestPrompt: زرار تخطّي + الضغط بره يقفل (onSkip من App: stage=done + سؤال المنطقة لو مش محددة، من غير ما يفتح الخريطة)
- [x] 2026-12-14: skip on location-popup no longer navigates to the map (App.tsx handleSkipLocation)
