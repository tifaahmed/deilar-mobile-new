# /account load error (2026-12-01)

## Request (verbatim)
> مقدرناش نحمّل البيانات
> اتأكد من النت وجرّب تاني
> جرّب تاني
>  http://localhost:3000/account

## Constraints
- No deleting/overwriting data without permission; UI text Egyptian Arabic.

## PROGRESS
- [x] Cause: local API (127.0.0.1:8004) answers 500, table promo_codes missing — 3 migrations pending on local DB ibusiness_medical_card_20261115
- [x] Checked later: the 3 migrations show Ran (batch 61, not run by this session); /mobile/shop answers 200
- [ ] Owner: confirm /account loads
