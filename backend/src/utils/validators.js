const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\-\s]{7,15}$/;

function isValidDateString(value) {
  if (typeof value !== 'string' || !DATE_REGEX.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isCheckOutAfterCheckIn(checkIn, checkOut) {
  if (!isValidDateString(checkIn) || !isValidDateString(checkOut)) return false;
  return checkOut > checkIn;
}

function calculateNights(checkIn, checkOut) {
  if (!isCheckOutAfterCheckIn(checkIn, checkOut)) return 0;
  const start = new Date(`${checkIn}T00:00:00Z`);
  const end = new Date(`${checkOut}T00:00:00Z`);
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

function isValidEmail(email) {
  return typeof email === 'string' && EMAIL_REGEX.test(email.trim());
}

function isValidPhone(phone) {
  return typeof phone === 'string' && PHONE_REGEX.test(phone.trim());
}

function isPositiveInt(val) {
  const num = Number(val);
  return Number.isInteger(num) && num > 0;
}

function isNonNegativeInt(val) {
  const num = Number(val);
  return Number.isInteger(num) && num >= 0;
}

function hasDateOverlap(existingIn, existingOut, reqIn, reqOut) {
  return existingIn < reqOut && existingOut > reqIn;
}

module.exports = {
  isValidDateString,
  isCheckOutAfterCheckIn,
  calculateNights,
  isValidEmail,
  isValidPhone,
  isPositiveInt,
  isNonNegativeInt,
  hasDateOverlap
};
