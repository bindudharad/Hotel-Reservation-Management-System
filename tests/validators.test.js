const test = require('node:test');
const assert = require('node:assert/strict');

const {
  isValidDateString,
  isCheckOutAfterCheckIn,
  calculateNights,
  isValidEmail,
  isValidPhone,
  isPositiveInt,
  isNonNegativeInt,
  hasDateOverlap
} = require('../backend/src/utils/validators');

test('Date validation accepts valid YYYY-MM-DD and rejects invalid dates', () => {
  assert.equal(isValidDateString('2026-12-10'), true);
  assert.equal(isValidDateString('2026-02-30'), false);
  assert.equal(isValidDateString('10-12-2026'), false);
  assert.equal(isValidDateString(''), false);
});

test('isCheckOutAfterCheckIn enforces check_out > check_in', () => {
  assert.equal(isCheckOutAfterCheckIn('2026-12-10', '2026-12-13'), true);
  assert.equal(isCheckOutAfterCheckIn('2026-12-10', '2026-12-10'), false);
  assert.equal(isCheckOutAfterCheckIn('2026-12-12', '2026-12-10'), false);
});

test('calculateNights computes exact night count for billing', () => {
  assert.equal(calculateNights('2026-11-21', '2026-11-28'), 7);
  assert.equal(calculateNights('2026-12-10', '2026-12-11'), 1);
  assert.equal(calculateNights('2026-12-10', '2026-12-10'), 0);
});

test('hasDateOverlap treats checkout dates as exclusive', () => {
  // Existing: Dec 10 -> Dec 12. New: Dec 12 -> Dec 15 (starts on checkout) => NO overlap
  assert.equal(hasDateOverlap('2026-12-10', '2026-12-12', '2026-12-12', '2026-12-15'), false);
  // Existing: Dec 15 -> Dec 18. New: Dec 12 -> Dec 15 (ends on checkin) => NO overlap
  assert.equal(hasDateOverlap('2026-12-15', '2026-12-18', '2026-12-12', '2026-12-15'), false);
  // Existing: Dec 10 -> Dec 14. New: Dec 12 -> Dec 15 => OVERLAP
  assert.equal(hasDateOverlap('2026-12-10', '2026-12-14', '2026-12-12', '2026-12-15'), true);
});

test('Email, phone, and integer validators enforce constraints', () => {
  assert.equal(isValidEmail('aarav.sharma@example.com'), true);
  assert.equal(isValidEmail('invalid-email'), false);
  assert.equal(isValidPhone('9845011223'), true);
  assert.equal(isValidPhone('123'), false);
  assert.equal(isPositiveInt(101), true);
  assert.equal(isPositiveInt(0), false);
  assert.equal(isNonNegativeInt(0), true);
  assert.equal(isNonNegativeInt(-1), false);
});
