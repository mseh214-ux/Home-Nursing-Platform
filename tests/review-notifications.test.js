import test from 'node:test'
import assert from 'node:assert/strict'
import { audienceFor } from '../api/_fcm.js'
import { isLegacyReviewAlert } from '../api/notify.js'

const admin = { token: 'admin' }
const author = { token: 'author', review_id: 'review-one' }
const other = { token: 'other', review_id: 'review-two' }
const booking = { token: 'booking', code: 'booking-one' }
const tokens = [admin, author, other, booking]

test('review reply goes only to the matching review, never to admin devices', () => {
  assert.deepEqual(audienceFor(tokens, '', 'review-one'), [author])
  assert.deepEqual(audienceFor(tokens, '', 'unsubscribed-review'), [])
})

test('booking and general alert audiences are unchanged', () => {
  assert.deepEqual(audienceFor(tokens, 'booking-one', ''), [admin, booking])
  assert.deepEqual(audienceFor(tokens, '', ''), [admin])
})

test('the old queued new-review alert is suppressed, not the reply or booking alert', () => {
  assert.equal(isLegacyReviewAlert('/admin/reviews', '', ''), true)
  assert.equal(isLegacyReviewAlert('/reviews', '', 'review-one'), false)
  assert.equal(isLegacyReviewAlert('/admin/bookings', '', ''), false)
})
