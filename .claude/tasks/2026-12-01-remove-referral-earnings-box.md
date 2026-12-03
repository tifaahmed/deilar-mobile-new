# Remove referral earnings box from /account/personal (2026-12-01)

## Request (verbatim)
> http://localhost:3000/account/personal  remove «لو بعتت عضوية لحد، هيجيلك ربح زي ما حصل معاك، وهو كمان بياخد خصم على أول اشتراك: شهري/نصف سنوي/سنوي — الخصم / ربحك»

## PROGRESS
- [x] Hidden on /account/personal (`hideEarnings`); the invite screen keeps it; tsc + referral tests
- [ ] Owner confirms
