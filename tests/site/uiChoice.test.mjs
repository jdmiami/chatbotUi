// Signing in to Orbit, Simple or Open Studio (lib/uiChoice.ts): the look the sign-in page starts on, and where
// signing in goes. Run with: npm run test:site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { afterLogin, uiForLogin } from '../../lib/uiChoice.ts';

test('the sign-in page starts on the look the link asked for, else the last one picked, else Orbit', () => {
  assert.equal(uiForLogin('/lite', 'orbit'), 'simple');
  assert.equal(uiForLogin('/orbit', 'simple'), 'orbit');
  assert.equal(uiForLogin('/', 'simple'), 'simple');
  assert.equal(uiForLogin('/', undefined), 'orbit');
  assert.equal(uiForLogin('/code', 'nonsense'), 'orbit');
  assert.equal(uiForLogin('/open/', 'simple'), 'open');
  assert.equal(uiForLogin('/', 'open'), 'open');
});

test('signing in opens the look picked, unless it was on the way to another page of the site', () => {
  assert.equal(afterLogin('/', 'simple'), '/lite');
  assert.equal(afterLogin('/', 'orbit'), '/orbit');
  assert.equal(afterLogin('/lite', 'orbit'), '/orbit');
  assert.equal(afterLogin('/orbit', 'simple'), '/lite');
  assert.equal(afterLogin('/code', 'simple'), '/code');
  assert.equal(afterLogin('/', 'open'), '/open');
  assert.equal(afterLogin('/open', 'orbit'), '/orbit');
  assert.equal(afterLogin('/orbit', 'open'), '/open');
  assert.equal(afterLogin('/', null), '/');
  // Only pages of this site.
  assert.equal(afterLogin('//evil.example', 'orbit'), '/orbit');
  assert.equal(afterLogin('https://evil.example', null), '/');
});
