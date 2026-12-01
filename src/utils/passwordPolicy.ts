export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 128;

const BREACHED_PASSWORDS = new Set([
  '123456789012',
  '1234567890123',
  '12345678901234',
  'password1234',
  'password12345',
  'password123456',
  'qwerty123456',
  'qwertyuiop12',
  'qwertyuiopas',
  'admin1234567',
  'administrator',
  'welcome12345',
  'letmein12345',
  'iloveyou1234',
  'changeme1234',
  'universalmovers',
  'universal123',
  'aaaaaaaaaaaa',
  '000000000000',
  '111111111111',
]);

export function validatePassword(password: string): string | null {
  if (!password || typeof password !== 'string') {
    return 'Password is required.';
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `Password must not exceed ${MAX_PASSWORD_LENGTH} characters.`;
  }
  if (BREACHED_PASSWORDS.has(password.trim().toLowerCase()) || /^(.)\1+$/.test(password)) {
    return 'This password is too common or breached. Please choose a stronger password.';
  }
  return null;
}
