# 2026-12-27 — release on the real production commits

## Request (user's pasted message, verbatim)
Production is NOT the base you used. No deploy, no push, nothing on the server.
FACTS: backend production 6addc00 on origin/main (merchant portal, coupons). Website production 9c53a8f on origin/main PLUS uncommitted files, saved in /home/tifaa/projects/deilar/deilar-export (patch + tar). Shared Hostinger: no systemctl, no sudo, PHP 8.4 through the project wrapper, Node 22, SSR not running, no queue worker, cron unconfirmed. Jobs waiting: backend 1,628 since 2026-08-12 (mostly member notifications); website 92,551 since 2026-11-17 (RecordPageVisit, SendVisit, some SendContactMessage).
1. Save uncommitted work on a local wip branch in each project (named files, no git add -A, no secrets). Report how it differs from production.
2. git fetch. New worktrees, release/2026-12-27 from the real production commits. Website: first commit the exported patch + untracked files as "production snapshot".
3. Merge the fix branches. Keep production features AND every security fix; on conflict the security check wins. List each conflict.
4. Review new production code (merchant login, coupons, CheckoutSignInController): login by card number, exposed names/phones, missing ownership checks. Fix what you find.
5. QUEUE AND CRON, report only: what each waiting job type would do if run now, personal data held, what schedule:run would trigger first time. Propose how to recover SendContactMessage and safely discard old visits and notifications. Which fixes need cron.
6. Full suites on merged code.
7. DEPLOY.md v4 for this hosting: no systemctl/sudo/nginx paths, new production commits, safe replacement of uncommitted server files only after confirming they are in the release. Never start a worker or cron.
Reply with only: merge done yes/no, conflicts, new test failures, problems found in item 4, and the queue plan.

## PROGRESS
- [ ] 0 export folder present (deilar-export was NOT found at start; step 1 of the paste = user runs scp)
- [ ] 1 wip  - [ ] 2 worktrees  - [ ] 3 merge  - [ ] 4 review  - [ ] 5 queue  - [ ] 6 suites  - [ ] 7 DEPLOY v4

### تسليم (2026-12-27 12:45)
الجلسة اللي كانت شغالة (deilar-app-mobile) وقفت 12:31. كملت من جلسة deilar-mobile-new بعد «كمل».
- اتعمل: wip branches (deilar, mobile)، worktrees rel-*، فروع release/2026-12-27 مدموجة (backend d403991، website 8336f14، app 1c1aa69). deilar-export مش موجود على الجهاز.
- [~] 4 مراجعة كود الإنتاج: إصلاح ربط موظف بالإيميل مكتوب في rel-backend (لسه commit)
- [ ] 5 queue  [ ] 6 suites  [ ] 7 DEPLOY v4  [ ] الرد

### 12:55
- [x] 2 worktrees  - [x] 3 merge (backend conflicts: OrderInvoiceController, Partner/OrderResource؛ app: src/App.tsx؛ website: none)
- [x] 4 review: rel-backend commit 457f284 (ربط موظف بالإيميل). CheckoutSignInController مش موجود في أي repo (غالباً في ملفات السيرفر اللي ما اتنسختش).
- [~] 6 suites: app 466/466؛ backend full (scratchpad/rel-be-full.log) و website full (rel-web-full.log) في الخلفية
- [~] 5 queue report (في الرد)  [x] 7 DEPLOY v4 (Downloads/deilar-final/DEPLOY.md؛ نسخة v3 في scratchpad)  [ ] الرد

### 13:05
- [x] 5 queue (في الرد)  - [x] 6 suites: app 466/466؛ backend 1188 passed / 12 failed (هي هي الـ12 القديمة)؛ website 917: مفيش فشل جديد عن 9c53a8f (واحد اتصلح)  - [x] الرد
- [ ] المستخدم: scp deilar-export → أعمل production snapshot على الموقع وأدمج وأراجع CheckoutSignInController
- [ ] قرار المستخدم: خطة الـqueue؛ الـcron
