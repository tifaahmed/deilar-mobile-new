# بيانات المتاجر (Store identifiers)

## الشركة
- العنوان: 44 Abdelmonem Reyad Street, Warrak, Giza
- الشكل القانوني: Limited Liability Company (LLC)

## iOS (App Store)
| البند | القيمة |
| --- | --- |
| Bundle ID | `com.card.dealer` |
| Team ID | `V8VVU3W5MC` |
| App Apple ID (ascAppId) | `6825271113` |
| SKU | `dealer001` |
| Apple account | الإيميل اللي بتدخل بيه App Store Connect (مش مكتوب هنا) |

- Xcode / `xcodebuild`: Bundle ID + Team ID
- Expo EAS (`eas submit`): `ascAppId` = `6825271113`، `appleTeamId` = `V8VVU3W5MC`
- Fastlane: `app_identifier` = `com.card.dealer`، `team_id` = `V8VVU3W5MC`
- Codemagic: شوف `codemagic.yaml` في جذر المشروع.

## App Store Connect API key
| البند | القيمة |
| --- | --- |
| الاسم | Deilar Upload |
| Issuer ID | `7e912adf-e1f5-4dcc-8f80-bca4d2e6a536` |
| Key ID | `W8ZZ5PPG26` |
| الصلاحية | App Manager |
| عمله | Omar Taha |
| آخر استخدام (وقت التسجيل) | 2026-10-21 |

- ملف المفتاح: `private_keys/AuthKey_W8ZZ5PPG26.p8` على الجهاز ده **بس** (متجاهَل في git، فمش هيبقى في أي clone). ممنوع يتعمله commit أو يتبعت في شات.
- في Codemagic: integration اسمه `deilar-asc` بالـ Issuer ID والـ Key ID وملف الـ `.p8` (يترفع هناك مباشرة).

## Android (Google Play)
- [`deilar-upload-certificate.pem`](deilar-upload-certificate.pem): شهادة **مفتاح الرفع** لجوجل بلاي (عامة، مفيهاش مفتاح خاص).
  - **مش بتاعة iOS** ومش بتنفع في توقيع Codemagic للآيفون (ده محتاج Apple Distribution certificate و App Store profile).
  - صالحة من 2026-09-23 لحد 2056-09-15.
  - SHA-256: `5A:DB:38:EC:E4:71:5A:72:C0:91:76:B3:ED:0F:05:FA:EC:D4:94:DC:35:15:01:EC:A1:C0:FD:57:6E:DB:0C:8A`
  - متأكدين إنها نفس توقيع `deilar-2.2.14-20.aab`.

## ممنوع يتحط في المشروع
المفاتيح الخاصة وكلمات السر: ملف الـ keystore/`.jks`، `.p12`، `.p8`، وملف service account.
