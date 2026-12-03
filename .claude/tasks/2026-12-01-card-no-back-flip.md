# Card with no back must not flip (2026-12-01)

## Request (verbatim)
> http://localhost:3000/card لو انا حددت ان مفيش ظهر للكارت لما ادوس عليه خلى الكارت ميلفش ويظهر فاضي

## PROGRESS
- [x] App ignored card_has_back; card no longer flips, hint hidden, download = front only, family zoom; backend overview sends card_has_back; tsc + tests
- [ ] Owner confirms
