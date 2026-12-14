# Remove national ID from add-relative (frontend)

## User request (verbatim)
http://localhost:3000/card/members  انا عايز ان اضافه القريب نشيل منها الرقم القومى سواء فرونت 

## Constraints / decisions
- User asked to remove national ID from "add relative" on /card/members, front end.
- This is a client-side UI change in the mobile app (`deilar-mobile-new`) only. No backend rule change. Backend still accepts national_id and still enforces "at least one of phone / date of birth / National ID" for member-added relatives (contract in AGENTS/CLAUDE).
- Need to confirm scope: AddMemberForm (the add form on /card/members) definitely. Also check FamilyCircle edit/add-child flows shown on same page for national_id fields — remove where it is "add relative" / member-facing add flow as requested; be careful not to break other flows that require it (wallet withdrawal uses national_id for Paymob payouts - must NOT remove).
- Do not delete/overwrite unrelated data. Keep change minimal.

## PROGRESS
- [x] Located add-relative UI on /card/members (AddMemberForm.tsx + FamilyCircle.tsx + MyCardView.tsx renders them)
- [x] Remove national_id field from AddMemberForm (add relative) - removed state, validation, form payload, and UI field; phone is now required
- [x] Check FamilyCircle "edit relative" / other relative forms on same page for national_id - FamilyCircle edit/details still shows national_id for existing relatives (not "add relative"); left unchanged to match requested scope. WithdrawPanel/ProfileView national_id untouched (different flows).
- [x] MyCardView.tsx legacy mock add-member modal also had national_id field; removed it too (same screen).
- [x] Update tests (src/test/addMemberForm.test.tsx)
- [x] Run relevant tests/build
- [ ] Report result / open questions

## Notes
- Wallet withdrawal (WithdrawPanel) requires national_id for Paymob - do NOT touch.
- ProfileView has national_id for the member's own profile - not "add relative"; do NOT touch unless asked.
