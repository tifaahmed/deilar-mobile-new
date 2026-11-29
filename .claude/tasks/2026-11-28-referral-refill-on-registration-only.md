# Quiz refill only when a friend REGISTERS with the code (not on a share tap)

## المطلوب (حرفياً)
i want when i share the app to someone and he downloaded the app and registred by using the referal code only then the one how shred the code get one more free trial in the games for one time and to get reward 1 pound in the wallet can you check becouse some one got free trial from just sharing the link not when the frend registred

## Found
- bug: POST /referral/shared grants +1 play on a share tap (quiz_share_refills_per_day = 1, from task 2026-11-19).
- already right: Referrals::claim -> QuizShareRefills::forReferral (+1 play, once per referral) + referral_signup_bonus (= 1 locally) once the phone is SMS-verified.

## Decisions
- additive / reversible: set quiz_share_refills_per_day to 0 by migration (default 0 too), backup first; endpoint kept for old builds, answers 409 disabled when 0; GET /loyalty omits share_refills_left_today when 0 (old builds show no false "already used" note).
- no files or rows deleted.

## PROGRESS
- [x] backend: migration + QuizShareRefills + controller + test
- [x] app: texts (ShareUnlock, invite screen) + tests
- [x] contract text in the three CLAUDE.md / AGENTS.md
- done: local DB migrated (backup ibusiness_medical/storage/app/backups/pre-quiz-share-off-20261128095756.sql); backend 48 tests pass; app tsc clean, 44 tests pass.
- [ ] user: deploy backend (back up, then `php artisan migrate`), new app build for the new texts, commit (nothing committed)
