export class UrlUtils {
  static validateUrl(url: string): boolean {
    try {
      const parsedUrl = new URL(url);
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        return false;
      }

      const hostname = parsedUrl.hostname.toLowerCase().replace(/^\[|\]$/g, '');
      if (
        hostname === 'localhost' ||
        hostname.endsWith('.localhost') ||
        hostname === '0.0.0.0' ||
        hostname === '::' ||
        hostname === '::1' ||
        hostname.startsWith('fc') ||
        hostname.startsWith('fd') ||
        hostname.startsWith('fe80:')
      ) {
        return false;
      }

      const ipv4 = hostname.split('.');
      if (ipv4.length === 4 && ipv4.every(part => /^\d+$/.test(part))) {
        const octets = ipv4.map(Number);
        if (octets.some(octet => octet < 0 || octet > 255)) {
          return false;
        }

        const [a, b] = octets;
        if (
          a === 10 ||
          a === 127 ||
          (a === 169 && b === 254) ||
          (a === 172 && b >= 16 && b <= 31) ||
          (a === 192 && b === 168) ||
          (a === 100 && b >= 64 && b <= 127) ||
          a === 0
        ) {
          return false;
        }
      }

      return true;
    } catch {
      return false;
    }
  }
}