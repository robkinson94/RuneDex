/**
 * External providers (Jagex Hiscores, OSRS Wiki, prices.runescape.wiki, Wise Old Man) ask for a
 * descriptive User-Agent with contact details (SPEC §6). Contact comes from config, never code.
 */
export interface UserAgentOptions {
  appName: string;
  appVersion: string;
  contact: string;
}

export function buildUserAgent({ appName, appVersion, contact }: UserAgentOptions): string {
  const trimmedContact = contact.trim();
  if (trimmedContact.length === 0) {
    throw new Error('A provider contact is required for the User-Agent');
  }
  return `${appName}/${appVersion} (${trimmedContact})`;
}
