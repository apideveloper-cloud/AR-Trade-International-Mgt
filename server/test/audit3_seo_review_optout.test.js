// Audit 3 (SEO, growth, field): a review request that is already waiting must not be mailed once its contact is on the opt-out list.
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../src/db.js';
import { fakeReviewDb } from './growth_review_fake.js';
import { isOptedOut, resendNow, runReviewJob } from '../src/growth/reviewRequests.js';
import { setDeps } from '../src/growth/reviewRequestsMail.js';

const realQuery = pool.query;
after(() => { pool.query = realQuery; });
const DAY = 864e5;
const ON = { enabled: true, delayDays: 3, reminder: true, reminderDays: 7, expireDays: 30 };
const items = [{ order_id: 'ORD-1', product_id: 1, name: 'HP 12A Toner', img: '' }];
const waiting = (o = {}) => ({ id: 1, order_id: 'ORD-1', user_id: 5, name: 'Rahim', email: 'rahim@example.com', phone: '017 1234 5678', channel: 'email', status: 'Queued',
  send_at: new Date(0), expires_at: new Date(40 * DAY), sent_at: null, opened_at: null, reviewed_at: null, reminder_at: null, last_error: '', ...o });
let sent;
beforeEach(() => { sent = []; setDeps({ sendMail: async m => { sent.push(m); return true; }, origin: async () => 'https://shop.test', mailReady: () => true }); });

test('control: a waiting request is mailed when nobody opted out', async () => {
  const db = fakeReviewDb({ items, settings: ON });
  db.requests.push(waiting());
  assert.equal((await runReviewJob({ now: 4 * DAY })).sent, 1);
  assert.equal(sent.length, 1);
});

test('job: a contact on the opt-out list is not mailed, even when the phone was typed another way', async () => {
  const db = fakeReviewDb({ items, settings: ON });
  db.requests.push(waiting());
  db.optouts.push({ id: 1, contact_key: '8801712345678', kind: 'phone' }); // opted out through another order, in the 8801... form
  const r = await runReviewJob({ now: 4 * DAY });
  assert.equal(r.sent, 0);
  assert.equal(sent.length, 0);
  assert.equal(db.requests[0].status, 'OptedOut');
});

test('job: the reminder is not sent after an opt-out either', async () => {
  const db = fakeReviewDb({ items, settings: ON });
  db.requests.push(waiting({ status: 'Sent', sent_at: new Date(4 * DAY) }));
  db.optouts.push({ id: 1, contact_key: 'rahim@example.com', kind: 'email' });
  const r = await runReviewJob({ now: 12 * DAY });
  assert.equal(r.reminded, 0);
  assert.equal(sent.length, 0);
  assert.equal(db.requests[0].status, 'OptedOut');
});

test('staff re-send refuses an opted-out contact', async () => {
  const db = fakeReviewDb({ items, settings: ON });
  db.requests.push(waiting());
  db.optouts.push({ id: 1, contact_key: 'rahim@example.com', kind: 'email' });
  await assert.rejects(resendNow(1, 4 * DAY), e => e.status === 409 && /opted out/.test(e.message));
  assert.equal(sent.length, 0);
});

test('isOptedOut is false for a row without a usable contact', async () => {
  fakeReviewDb({ items, settings: ON });
  assert.equal(await isOptedOut({ email: '', phone: '' }), false);
});
