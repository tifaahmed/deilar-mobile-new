# Promo codes (backend + website + app)

## Request (verbatim, owner, 2026-12-01)
> i want to add promocode in the system  with all the ideas of the promocode in the website and mopile app and add the control from the dashboard  and add logs for any one used it and add controll on what it will apply likr product or order fisical card oe supscription of member or for the sepling membership

## Reading
Promo codes in ibusiness_medical (owns rules), drawn by deilar (website) and deilar-mobile-new (app).
Admin dashboard control, usage logs, scope: products / whole order / physical cards / member subscription /
sibling-relative membership (assumed "sepling" = relative's own subscription).

## Decisions / constraints
- Additive only; no deletion of data (global rule). Tests on throwaway DB only.
- App Arabic = Egyptian colloquial. Contract section must be updated in all 3 projects.

## Design (chosen)
- Tables (additive): promo_codes (soft delete), promo_redemptions (usage log: reserved|used|released),
  promo_logs (every check/reject/apply/release + admin changes); columns promo_code_id/promo_code/promo_discount
  on orders and membership_subscriptions.
- Rules in `app/Support/PromoCodes.php`. Types percent|fixed|free_shipping; max discount, min amount, dates, total limit,
  per-user limit, contexts products|physical_cards|membership|relative_fee, product/store restriction, plans, member kinds,
  channels, specific phones, members only, first purchase only, allow with points / wallet / referral. Master switch
  setting `promo_codes_enabled`. Bulk generate. Discount reduces total_amount (points/wallet apply after). COD fee never discounted.
- API: POST /mobile/promo/check, /partner/promo/check; `promo_code` on order/subscribe/physical/relative endpoints.
  Invalid code at placement = 422 {reason}, never silently full price.

## PROGRESS
- [x] Explore existing checkout / payment code
- [x] Backend: migration, rules, endpoints, logs, admin pages, assets built; PromoCodeTest 9/9; payment regression 146/148
      (2 TrialCardTest failures, recorded earlier in 2026-11-29 task files); dashboard checked in a browser on the test DB
- [x] App: PromoCodeField in cart, physical cards, relative fee, subscribe / pay page; tsc clean; vitest 414 tests
      (all pass; under load a few time out or flake, pass when re-run)
- [x] Website: checkout, physical cards, account subscribe, card page, order page; build ok; relay test ok
      (5 failures + 3 errors identical on a clean copy of HEAD); relative fee screen does not exist on the website
- [x] Contract item 27 in the 3 projects
- [ ] Owner: back up the DB, `php artisan migrate --force` in ibusiness_medical (NOT run on the local/live DB)
- [ ] Owner: manual try on real data, then confirm; nothing committed; app needs a new release
- Not done: no browser/device screenshot of the app and website promo field

## Re-run
Backend tests: copy phpunit.xml with DB_DATABASE=ibusiness_phpunit_test, then
`DB_DATABASE=ibusiness_phpunit_test php vendor/bin/phpunit -c <copy> --filter PromoCodeTest`
