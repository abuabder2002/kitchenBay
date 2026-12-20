/**
 * Single source of truth for the sender shown on every outgoing email.
 *
 * The display name and address are fixed here instead of coming from the
 * SMTP_FROM env var, which on the live site still held an old
 * "ShopNest Alerts <abdershaheen4@gmail.com>" value.
 *
 * NOTE: with Gmail SMTP the real sender address is always the account that
 * logs in (SMTP_USER) unless the From address is a verified "Send mail as"
 * alias of that account. So the address only changes once SMTP_USER /
 * SMTP_PASSWORD are switched to the business account.
 */
export const MAIL_BRAND_NAME = 'Kitchenbay';
export const BUSINESS_EMAIL = 'kitchenbaypvtltd@gmail.com';

export function getMailFrom(): string {
  const address = (process.env.MAIL_FROM_ADDRESS || BUSINESS_EMAIL).trim();
  return `"${MAIL_BRAND_NAME}" <${address}>`;
}
