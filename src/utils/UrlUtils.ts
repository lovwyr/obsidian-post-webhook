export class UrlUtils {
  static validateUrl(url: string, allowLocalNetwork = false): boolean {
    try {
      const parsedUrl = new URL(url);
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        return false;
      }

      const hostname = parsedUrl.hostname.toLowerCase().replace(/^\[|\]$/g, '');
      const isLocalHostname = hostname === 'localhost' || hostname.endsWith('.localhost');
      if (isLocalHostname) {
        return allowLocalNetwork;
      }

      if (hostname === '0.0.0.0' || hostname === '::') {
        return false;
      }

      if (hostname === '::1') {
        return allowLocalNetwork;
      }

      const ipv4MappedIpv6 = /^::ffff:([a-f0-9]{1,4}):([a-f0-9]{1,4})$/.exec(hostname);
      if (ipv4MappedIpv6) {
        const high = Number.parseInt(ipv4MappedIpv6[1], 16);
        const low = Number.parseInt(ipv4MappedIpv6[2], 16);
        const octets = [high >> 8, high & 0xff, low >> 8, low & 0xff];
        const [a, b] = octets;
        const isPrivateOrLoopback =
          a === 127 ||
          a === 10 ||
          (a === 172 && b >= 16 && b <= 31) ||
          (a === 192 && b === 168);
        const isAlwaysBlocked =
          (a === 169 && b === 254) ||
          (a === 100 && b >= 64 && b <= 127) ||
          a === 0;

        if (isAlwaysBlocked || (isPrivateOrLoopback && !allowLocalNetwork)) {
          return false;
        }
      }

      const ipv4 = hostname.split('.');
      if (ipv4.length === 4 && ipv4.every(part => /^\d+$/.test(part))) {
        const octets = ipv4.map(Number);
        if (octets.some(octet => octet < 0 || octet > 255)) {
          return false;
        }

        const [a, b] = octets;
        const isPrivateOrLoopback =
          a === 127 ||
          a === 10 ||
          (a === 172 && b >= 16 && b <= 31) ||
          (a === 192 && b === 168);
        const isAlwaysBlocked =
          (a === 169 && b === 254) ||
          (a === 100 && b >= 64 && b <= 127) ||
          a === 0;

        if (isAlwaysBlocked || (isPrivateOrLoopback && !allowLocalNetwork)) {
          return false;
        }
      }

      const isPrivateOrLoopbackIpv6 =
        hostname.includes(':') && (hostname.startsWith('fc') || hostname.startsWith('fd'));
      const isLinkLocalIpv6 = hostname.includes(':') && hostname.startsWith('fe80:');
      if (isLinkLocalIpv6 || (isPrivateOrLoopbackIpv6 && !allowLocalNetwork)) {
        return false;
      }

      return true;
    } catch {
      return false;
    }
  }
}