# Password sign-in + verified-phone filter

## Request (verbatim, owner, 2026-12-01)
> after finish the promo code i want that in the mobile app and the website after the member used the otp once the coulmn phone verfied become true so in the dashboard i can filter the tru members verified phones also in the rigester from in the mobile or the website add input for password must be field so if the user logedout and needed to login again if he tried to login by membership number or phone number the next step is to add the password and ofcorse if he want to not write the password there is abutton called try anothr way and threre the another way  is by send otp when click i sent the otp and conferm it from the member but if he added the password he will loge in  easly ,  also add button on the user acount website or app spesificaly to change password and threre anly add the neew password not need for the old one

## Constraints
- Additive only; tests on a throwaway DB; app Arabic Egyptian; contract updated in all 3 projects; backend owns the rules.
- Promo codes task (2026-12-01-promo-codes.md) finished before this one; nothing committed.

## Findings / design
- phone_verified_at already exists and is set when a REAL SMS code is typed back (contract 15); old migration marked all
  non-relatives verified. Fixed/master codes do not verify. Missing: dashboard filter + badge; changed phone must unverify.
- Existing passwords are NOT trustworthy (imports use the card number): new column users.password_set_at; only passwords
  chosen by the member (or typed by an admin) allow member password sign-in; any other password write clears it.
  Staff accounts (with roles) never use member password sign-in/set.
- API: POST /mobile|partner/auth/password {phone|card_number, password} (5 tries / 15 min per account);
  has_password in phone-check + card phone-hint; PUT /profile/member-password {password}; trial takes `password`
  (optional for old builds, required in new UIs); min 8.

## PROGRESS
- [x] Backend: migration, password sign-in + lockout, set password, partner card routes, verified-phone filter/chip,
      assets built; MemberPasswordTest 6/6; related tests 144/147 (2 TrialCardTest known, 1 MobileApiTest map pins)
- [x] App: password step + «try another way», password on the free-card form, change password; tsc ok; vitest 419/419
- [x] Website: phone OR card number sign-in, password step, trial password, change password; build + tsc ok; new tests ok
      (3 other failures: family list, trial reminder, assetlinks)
- [x] Contract item 28 in 3 projects
- [x] Local DB migrated
- [ ] Owner: deploy backend BEFORE
      website/app; new app release; try on real data; nothing committed
- [ ] Owner decision: old public /auth/login endpoints still accept old passwords (card number) — only throttled now
- Not done: no on-screen check of app / website screens
