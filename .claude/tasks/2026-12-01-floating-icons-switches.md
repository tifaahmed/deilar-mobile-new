# Show/hide the two floating icons from the dashboard (2026-12-01)

## Request (verbatim)
> حطه تبع خيار اظهره او لا من لوحه التحكم عشان لو حبيت اشوفوه بعدين ونفس الكلام للايقونه الثابته التانيه للواتس من مكان تحكم مختلف ليه

## Decisions
- Two separate settings. Recommend-a-provider defaults OFF (hidden today), WhatsApp/contact defaults ON (shown today).

## PROGRESS
- [x] Two settings (app_icon_refer_provider off, app_icon_whatsapp on) via /mobile/app-config; app draws them
- [x] «اعلى درجة ظهور ولكن تحت اي بوب اب»: icons z-900, lower popups raised
- [x] app 432/432, MobileAppConfigTest 3/3
- [ ] Owner OK: backup + migrate local DB (2026_12_01_130000, 140000); confirm on screen; app needs a new release
