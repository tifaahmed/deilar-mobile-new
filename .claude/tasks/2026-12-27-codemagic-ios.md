# Codemagic iOS workflow (TestFlight only) — 2026-12-27

## Request (verbatim)
deilar-mobile-new is now connected to Codemagic (personal account, free macOS M2 minutes), branch main. No codemagic.yaml exists yet.
1. First check how iOS 1.0 to 1.0.4 were built and signed. Report it.
2. Write codemagic.yaml in the repo root, one manual workflow, no automatic triggers: npm ci, iOS production build, cap sync ios, pod install, signing, IPA, upload to TestFlight only. Never submit to App Review.
3. Use an App Store Connect integration named exactly: deilar-asc. Put app variables in a group named: deilar_prod.
4. Cache npm and pods, max duration 45 minutes.
5. Fail before uploading if version is not 1.0.5, the build number was already used, the bundle ID is wrong, or aps-environment is not production.
6. .env.production is not in git: list the variable NAMES I must add to deilar_prod, never values. Say if any is a real secret.
7. Commit on main and give me the push command. Do not push yourself.
Never ask me for keys or certificates in chat.

## Decisions
- main only, no push, no keys/certificates in chat.

## PROGRESS
- [x] 1 history of builds/signing checked (git + docs)
- [x] 2-5 codemagic.yaml (YAML parses, bash -n ok, preflight tested with a fake App Store Connect; macOS steps NOT run)
- [x] 6 variable names: VITE_API_URL only
- [x] 7 commit on main (no push)

## Open (owner)
- Codemagic UI: integration deilar-asc, group deilar_prod, distribution certificate + App Store profile (Push enabled).
- First run is the real test.
