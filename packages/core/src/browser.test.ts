import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromeLink, isOtherAndroidBrowser, isOtherIosBrowser, isSnapshotBrowser } from './browser';

const A = 'Mozilla/5.0 (Linux; Android 13; TECNO KI5k) AppleWebKit/537.36 (KHTML, like Gecko)';
const CHROME = `${A} Chrome/143.0.0.0 Mobile Safari/537.36`;
const MINI_SAVING = 'Opera/9.80 (Android; Opera Mini/83.0.2254/191.249; U; fr) Presto/2.12.423 Version/12.16';
const MINI_NORMAL = 'Mozilla/5.0 (Linux; U; Android 13; TECNO KI5k Build/TP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 OPR/83.0.2254.73';
const I = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';

test('only Opera Mini’s data saving is a snapshot browser', () => {
  assert.equal(isSnapshotBrowser(MINI_SAVING), true);
  for (const ua of [MINI_NORMAL, CHROME, `${I} Version/18.5 Mobile/15E148 Safari/604.1`, '']) assert.equal(isSnapshotBrowser(ua), false);
});

test('Android: Chrome installs, others are sent to Chrome', () => {
  assert.equal(isOtherAndroidBrowser(CHROME), false);
  assert.equal(isOtherAndroidBrowser('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36'), false);
  for (const ua of [
    MINI_SAVING,
    MINI_NORMAL,
    `${A} SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36`,
    `${A} Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/500.0;]`,
    'Mozilla/5.0 (Android 13; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0',
  ])
    assert.equal(isOtherAndroidBrowser(ua), true, ua);
});

test('iPhone: only Safari counts as Safari', () => {
  assert.equal(isOtherIosBrowser(`${I} Version/18.5 Mobile/15E148 Safari/604.1`), false);
  assert.equal(isOtherIosBrowser(`${I} CriOS/143.0 Mobile/15E148 Safari/604.1`), true);
  assert.equal(isOtherIosBrowser(`${I} Mobile/15E148 Instagram 350.0`), true);
  assert.equal(isOtherIosBrowser(CHROME), false);
});

test('the Chrome link keeps the page', () => {
  const link = chromeLink('https://www.onyxrepair.online/app?a=1');
  assert.ok(link.startsWith('intent://www.onyxrepair.online/app?a=1#Intent;scheme=https;package=com.android.chrome;'));
  assert.ok(link.endsWith(';end'));
});
