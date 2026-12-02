export interface PackageGroupLinks {
  telegramGroupUrl: string | null;
  whatsappGroupUrl: string | null;
}

export interface PackageGroupsResponse extends PackageGroupLinks {
  hasAccess: boolean;
}

export interface UserPackageGroup extends PackageGroupLinks {
  id: number;
  name: string;
}

export function parsePackageGroupLinks(input: { telegramGroupUrl?: unknown; whatsappGroupUrl?: unknown }): { links: Partial<PackageGroupLinks> } | { error: string } {
  const links: Partial<PackageGroupLinks> = {};
  for (const field of ['telegramGroupUrl', 'whatsappGroupUrl'] as const) {
    const value = input[field];
    if (value === undefined) continue;
    if (value === null || value === '') { links[field] = null; continue; }
    const label = field === 'telegramGroupUrl' ? 'Telegram' : 'WhatsApp';
    const hosts = field === 'telegramGroupUrl' ? ['t.me', 'telegram.me'] : ['chat.whatsapp.com'];
    try {
      if (typeof value !== 'string' || value.trim().length > 2048) throw new Error();
      if (!value.trim()) { links[field] = null; continue; }
      const url = new URL(value.trim());
      if (url.protocol !== 'https:' || !hosts.includes(url.hostname) || url.username || url.password || url.port || !url.pathname.slice(1).trim()) throw new Error();
      links[field] = url.href;
    } catch {
      return { error: `Link grup ${label} harus berupa URL HTTPS ${hosts[0]} yang valid.` };
    }
  }
  return { links };
}
