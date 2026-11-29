#!/usr/bin/env node
/**
 * Generated questions are only ever ADDED now (topup.mjs). Rebuilding a whole .gen file would give old ids to other
 * questions — players' progress is stored by id — and bring back the repeats that were removed.
 */
console.error('assemble.mjs is retired: use  node scripts/quizgen/topup.mjs <ar|en> <section> <how many>');
process.exit(2);
