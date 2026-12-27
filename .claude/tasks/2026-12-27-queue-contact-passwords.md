# 2026-12-27 — queue, contact messages, passwords, expired cards, cron

## Request (pasted, verbatim)
deilar-export is now on this laptop. No deploy, no push, nothing on the server.
1. Check the SHA-256 sums, then add the patch and untracked files to the website release as "production snapshot". Report conflicts.
2. Review CheckoutSignInController, its popup and routes: login method, rate limits, exposed names or phones. Fix what you find.
3. APPROVED: new "contact us" messages are sent immediately, without the queue. If sending fails, keep the message and log it without personal data.
4. List every other place that still uses the queue. For each: needed now or not, and make the needed ones work without a worker.
5. Never put a plain-text password in a job, email or log. Fix it.
6. APPROVED: fix the midnight command so expired cards stay "expired".
7. OLD JOBS: write, test and document, but do not run: a. backup of both jobs tables, permission 600 b. export of old contact messages to a private file for my team c. a delete command with a dry run, by job type d. never run the old membership/relatives jobs; list how many exist and whether any real member data is missing because of them
8. CRON: list the exact hPanel cron lines for both projects and what each does on its first run. We add them only after the deploy is verified.
9. Run the affected tests plus the full website suite. Update DEPLOY v4.
Reply with only: website complete yes/no, new failures, problems found and fixed, and how many old contact messages exist if you can tell.

## PROGRESS
- [ ] 1,2 BLOCKED: ../deilar-export not on this machine (checked 13:17)
- [x] 3 - [x] 4 - [x] 5 - [x] 6 - [x] 7 (website 1f41c91, backend new commit)  - [ ] 8  - [~] 9 full suites running; DEPLOY pending
Work in _worktrees/rel-backend and rel-website (release/2026-12-27). DB tests: backend membership_test only, one run at a time.

## 14:46 — export folder arrived (new paste, same request; extra: item 9 read-only check in DEPLOY for test user store1; reply only: website complete yes/no, new failures, problems fixed)
- [x] 3 4 5 6 7 already committed (website 702c097, backend d85f66e)
- [~] 1 production snapshot  - [ ] 2 CheckoutSignInController review  - [ ] 4 queue list re-check  - [ ] 8 cron lines  - [ ] 9 store1 check  - [ ] 10 suites + DEPLOY v4

### 15:25 done
- [x] 1 snapshot ff8f005 merged, no conflicts (no reference SHA sums existed)  - [x] 2 popup fixes (website ca5efbd)  - [x] 8 cron (DEPLOY 7ج)  - [x] 9 store1 check (DEPLOY 3.6, not run)  - [x] 10 suites: website no new failures vs ff8f005 (92 old); DEPLOY updated (old copy in scratchpad)
- Open: MarketingPage::Stores missing in PageBlueprint (pre-existing, not fixed). No push/deploy.

## 15:30 new request (verbatim): "fix the failed"  (+ "gave report every 5m and the percent from 100")
Scope: all failing tests — backend 13 (rel-backend), website 92 (rel-website). No deploy/push; security checks win over old tests.
- [~] backend 0/13  - [ ] website 0/92
- [x] fix the failed: backend 1203 passed / 25 skipped / 0 failed (7b97f9e); website 923/923 (0987e7d). DEPLOY.md updated. No deploy, no push.
