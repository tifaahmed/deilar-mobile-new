# /card/members: «add» scrolls to the form every time (2026-12-01)

## Request (verbatim)
> http://localhost:3000/card/members  اضافه عضو بتخليك تنزل لتحت تشوف الفورمه بس لما بتطلع وتدوش اضافه تانى مش بينزل صلح ده

## PROGRESS
- [x] Cause: second press changes no state, so the scroll effect did not run; press counter added
- [x] tsc + tests
- [ ] Owner confirms
