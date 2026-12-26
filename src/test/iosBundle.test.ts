// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const out = mkdtempSync(path.join(tmpdir(), 'ios-bundle-'));
let code = '';

beforeAll(() => {
  execFileSync('npx', ['vite', 'build', '--mode', 'ios', '--outDir', out, '--logLevel', 'error'], { cwd: root, env: { ...process.env, NODE_ENV: 'production' } });
  const assets = path.join(out, 'assets');
  code = readdirSync(assets).filter((f) => f.endsWith('.js')).map((f) => readFileSync(path.join(assets, f), 'utf8')).join('\n');
}, 300_000);

afterAll(() => rmSync(out, { recursive: true, force: true }));

describe('the App Store bundle', () => {
  it('does not contain the screen-visit or the install-matching call', () => {
    expect(code).toContain('/mobile/');
    expect(code).not.toContain('mobile/visits');
    expect(code).not.toContain('referral/match');
  });

  it('leaves no call behind for a feature switched off in ios.features.json', () => {
    const features = JSON.parse(readFileSync(path.join(root, 'ios.features.json'), 'utf8')) as { withdrawals: boolean; transfers: boolean };
    expect(code.includes('/wallet/withdrawals')).toBe(features.withdrawals);
    expect(code.includes('/transfers')).toBe(features.transfers);
  });

  it('ships with cash-out and member transfers OFF, so no server setting can show them', () => {
    const features = JSON.parse(readFileSync(path.join(root, 'ios.features.json'), 'utf8')) as { withdrawals: boolean; transfers: boolean };
    expect(features).toMatchObject({ withdrawals: false, transfers: false });
    for (const trace of ['/wallet/withdrawals', '/transfers', 'withdraw-panel', 'transfers-panel', 'transfer-received', 'share-points-', 'شارك نقاطك']) {
      expect(code, trace).not.toContain(trace);
    }
  });
});
