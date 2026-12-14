# Apple rejection 2.5.19 — contacts / "Find friends" (2026-12-12)

## Request (verbatim summary)
Apple rejected under 2.5.19 "hidden personal data collection" because of Find friends (reads contacts, sends numbers to server). Wanted: (1) contacts read only on button tap, JS+native; (2) pre-permission screen (Allow / Not now); (3) send phone numbers only, E.164, SHA-256 on device, no names/emails; (4) backend compares hashes, returns matches only, stores nothing; (5) works if denied, no nagging; (6) NSContactsUsageDescription ar+en; (7) PrivacyInfo.xcprivacy mentions Contacts; (8) remove other unnecessary collection; (9) summary + App Review Notes text.

## Notes
- App is CAPACITOR (not React Native CLI): @capacitor-community/contacts, src/utils/contacts.ts, QuizFriends.tsx. Backend ../ibusiness_medical (POST /loyalty/friends, V1MemberLoyaltyController::friends).
- No PrivacyInfo.xcprivacy exists in ios/.
- Backend must keep accepting plain phones for old builds; add `hashes`.

## PROGRESS
- [x] audit (Capacitor; no other collection found in code; policy text claims screens/device usage data — owner to verify)
- [x] app: consent screen, hashing, no contacts read on open (tests 5 pass, full 435)
- [x] backend friendsByHash + test (2 pass)
- [x] Info.plist, PrivacyInfo.xcprivacy + pbxproj ref
- [ ] Mac: npx cap update ios (contacts pod not in Podfile yet), build, test on iPhone
- [ ] tests, summary, review notes

## ROUND 2 (2026-12-12) — request
1 audit analytics/crash SDKs (app, Podfile, ios/App/App, backend) + backend activity logging; 2 website privacy page (~/projects/deilar/deilar): add contacts paragraph ar+en, say site + Deilar app iOS/Android (incl. meta description), keep/remove "usage data & device type" by audit; 3 ensure POST /loyalty/friends body is not logged; 4 CFBundleVersion 13 (Version stays 1.0.5), npm run build + npx cap sync ios; 5 update task+CLAUDE.md, report what stays/goes in App Privacy and manual steps.
- [x] 1 audit  - [x] 2 website (deilar: lang ar/en, privacy.tsx, PageBlueprint, migration 2026_12_12_100000, test; pest 10 pass; NOT deployed)  - [x] 3 logging (LogApiFailures hardened)  - [x] 4 build (CFBundleVersion 13, npm run build ok, cap sync ios ok; pod install skipped on Linux)  - [x] 5 report
- [ ] Owner: deploy website + run migration; on Mac: npx cap update ios / pod install, Archive, App Privacy edit, resubmit
