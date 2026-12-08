/**
 * Parse an incoming Host / hostname header into a tenant slug or custom domain.
 * Supports local LAN wildcard domains like `<slug>.192.168.100.74.nip.io` and `*.sslip.io`.
 */
export function resolveTenantFromHostname(
  hostOrHostname: string,
  platformDomainInput = process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || 'scholars.ng'
): { identifier: string; isCustomDomain: boolean; rawHostname: string } {
  const rawHostname = hostOrHostname.split(':')[0].toLowerCase().trim();
  const hostname = rawHostname.startsWith('www.') ? rawHostname.slice(4) : rawHostname;
  const platformDomain = platformDomainInput.toLowerCase();

  if (!hostname) {
    return { identifier: '', isCustomDomain: false, rawHostname };
  }

  // Wildcard IP-based dev domains: <slug>.192.168.100.74.nip.io / sslip.io
  const nipMatch = hostname.match(/^([a-z0-9-]+)\.(?:\d{1,3}\.){4}(?:nip|sslip)\.io$/);
  if (nipMatch) {
    return { identifier: nipMatch[1], isCustomDomain: false, rawHostname };
  }

  // Bare IP-based dev domains (e.g. 192.168.100.74.nip.io) or raw IPv4
  if (
    /^(?:\d{1,3}\.){4}(?:nip|sslip)\.io$/.test(hostname) ||
    /^(?:\d{1,3}\.){3}\d{1,3}$/.test(hostname)
  ) {
    return { identifier: '', isCustomDomain: false, rawHostname };
  }

  if (hostname.endsWith('.localhost')) {
    return { identifier: hostname.replace(/\.localhost$/, ''), isCustomDomain: false, rawHostname };
  }
  if (hostname.endsWith('.scholars.local')) {
    return { identifier: hostname.replace(/\.scholars\.local$/, ''), isCustomDomain: false, rawHostname };
  }
  if (hostname.endsWith(`.${platformDomain}`)) {
    const escaped = platformDomain.replace(/\./g, '\\.');
    return { identifier: hostname.replace(new RegExp(`\\.${escaped}$`), ''), isCustomDomain: false, rawHostname };
  }
  if (hostname.endsWith('.scholars.ng')) {
    return { identifier: hostname.replace(/\.scholars\.ng$/, ''), isCustomDomain: false, rawHostname };
  }
  if (hostname.endsWith('.resultspro.ng')) {
    return { identifier: hostname.replace(/\.resultspro\.ng$/, ''), isCustomDomain: false, rawHostname };
  }

  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === 'scholars.local' ||
    hostname === platformDomain ||
    hostname === 'scholars.ng' ||
    hostname === 'resultspro.ng' ||
    hostname.endsWith('.vercel.app') ||
    hostname.endsWith('.onrender.com')
  ) {
    return { identifier: '', isCustomDomain: false, rawHostname };
  }

  return { identifier: rawHostname, isCustomDomain: true, rawHostname };
}
