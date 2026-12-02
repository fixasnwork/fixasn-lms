import { describe, expect, it } from 'vitest';
import { parsePackageGroupLinks } from './packageGroups';

describe('package group links', () => {
  it('accepts Telegram and WhatsApp invite links and clears blank fields', () => {
    expect(parsePackageGroupLinks({ telegramGroupUrl: ' https://t.me/+invite ', whatsappGroupUrl: 'https://chat.whatsapp.com/Invite' })).toEqual({ links: { telegramGroupUrl: 'https://t.me/+invite', whatsappGroupUrl: 'https://chat.whatsapp.com/Invite' } });
    expect(parsePackageGroupLinks({ telegramGroupUrl: '', whatsappGroupUrl: null })).toEqual({ links: { telegramGroupUrl: null, whatsappGroupUrl: null } });
    expect(parsePackageGroupLinks({})).toEqual({ links: {} });
  });
  it.each(['javascript:alert(1)', 'http://t.me/+invite', 'https://t.me.evil.example/invite', 'https://evil.example/t.me', 'https://user:pass@t.me/+invite', 'https://t.me/', 'https://t.me:8080/+invite'])('rejects unsafe or unrelated Telegram URLs: %s', (url) => {
    expect(parsePackageGroupLinks({ telegramGroupUrl: url })).toHaveProperty('error');
  });
  it('rejects non-group WhatsApp links and non-string values', () => {
    expect(parsePackageGroupLinks({ whatsappGroupUrl: 'https://wa.me/12345' })).toHaveProperty('error');
    expect(parsePackageGroupLinks({ telegramGroupUrl: 42 })).toHaveProperty('error');
  });
});
