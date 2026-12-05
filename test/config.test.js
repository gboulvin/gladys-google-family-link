import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults and empty cookies with no argument', () => {
  assert.deepEqual(normalizeConfig(), { ...DEFAULT_CONFIG, cookies: '' });
});

test('normalizeConfig trims the pasted cookies', () => {
  assert.equal(normalizeConfig({ cookies: '  SAPISID=abc\n' }).cookies, 'SAPISID=abc');
});

test('normalizeConfig coerces a numeric string and ignores garbage', () => {
  assert.equal(normalizeConfig({ poll_frequency: '600' }).poll_frequency, 600);
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 300);
});
