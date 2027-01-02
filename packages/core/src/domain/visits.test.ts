import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { VISIT_PAGES, VISIT_SOURCES, visitPage, visitSource } from './visits';

const from = (x: Partial<Parameters<typeof visitSource>[0]>) => visitSource({ referrer: '', search: '', homeScreen: false, userAgent: 'Mozilla/5.0', host: 'www.onyxrepair.online', ...x });

describe('website traffic', () => {
  it('tells where visitors come from', () => {
    assert.equal(from({ referrer: 'https://www.google.com/' }), 'google');
    assert.equal(from({ referrer: 'https://www.google.cm/' }), 'google');
    assert.equal(from({ referrer: 'android-app://com.google.android.googlequicksearchbox/' }), 'google');
    assert.equal(from({ referrer: 'https://www.bing.com/' }), 'search');
    assert.equal(from({ referrer: 'https://l.facebook.com/' }), 'facebook');
    assert.equal(from({ userAgent: 'Mozilla/5.0 [FBAN/FBIOS;FBAV/450]' }), 'facebook');
    assert.equal(from({ referrer: 'https://l.instagram.com/' }), 'instagram');
    assert.equal(from({ search: '?utm_source=WhatsApp' }), 'whatsapp');
    assert.equal(from({ referrer: 'https://pro.onyxrepair.online/' }), 'onyx');
    assert.equal(from({ referrer: 'https://www.camerounweb.com/x' }), 'other');
  });

  it('is not fooled by look-alike or missing addresses', () => {
    assert.equal(from({ referrer: 'https://notgoogle.com/' }), 'other');
    assert.equal(from({ referrer: 'https://google.evil.com.example/' }), 'other');
    assert.equal(from({ referrer: 'https://www.onyxrepair.online/services' }), 'direct');
    assert.equal(from({ referrer: 'not an address' }), 'direct');
    assert.equal(from({ search: '?utm_source=<script>' }), 'other');
    assert.equal(from({ referrer: 'https://www.google.com/', homeScreen: true }), 'app');
  });

  it('keeps the family of a page, never its address', () => {
    const pages = { '/': 'home', '/pro': 'home', '/technicians/42': 'technicians', '/pro/services': 'services', '/request/new': 'request', '/requests/9': 'request', '/pro/work/3': 'jobs', '/app': 'install', '/pro/app': 'install', '/account/delete': 'profile', '/whatever': 'other' };
    for (const [path, page] of Object.entries(pages)) assert.equal(visitPage(path), page, path);
  });

  it('only uses words the database accepts', () => {
    for (const source of VISIT_SOURCES) assert.match(source, /^[a-z]{1,20}$/);
    for (const page of VISIT_PAGES) assert.match(page, /^[a-zA-Z]{1,20}$/);
  });
});
