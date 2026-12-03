const emails = new Set(['emavericks22@gmail.com', 'projects@arkhimar.com']);

export function isPortfolioAdminEmail(email) {
  return emails.has(String(email || '').trim().toLowerCase());
}
