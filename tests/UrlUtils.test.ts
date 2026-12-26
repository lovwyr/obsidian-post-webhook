import { describe, expect, it } from 'vitest';
import { UrlUtils } from '../src/utils/UrlUtils';

describe('UrlUtils.validateUrl', () => {
  it('accepts public HTTP and HTTPS URLs', () => {
    expect(UrlUtils.validateUrl('https://example.com/webhook')).toBe(true);
    expect(UrlUtils.validateUrl('http://8.8.8.8/hook')).toBe(true);
  });

  it('rejects unsupported or malformed URLs', () => {
    expect(UrlUtils.validateUrl('ftp://example.com/file')).toBe(false);
    expect(UrlUtils.validateUrl('not a URL')).toBe(false);
  });

  it('rejects loopback and localhost targets', () => {
    expect(UrlUtils.validateUrl('http://localhost/hook')).toBe(false);
    expect(UrlUtils.validateUrl('http://127.0.0.1/hook')).toBe(false);
    expect(UrlUtils.validateUrl('http://[::1]/hook')).toBe(false);
  });

  it('rejects private and link-local IPv4 targets', () => {
    expect(UrlUtils.validateUrl('http://10.0.0.1/hook')).toBe(false);
    expect(UrlUtils.validateUrl('http://172.16.0.1/hook')).toBe(false);
    expect(UrlUtils.validateUrl('http://192.168.1.1/hook')).toBe(false);
    expect(UrlUtils.validateUrl('http://169.254.169.254/hook')).toBe(false);
  });

  it('rejects private and link-local IPv6 targets', () => {
    expect(UrlUtils.validateUrl('http://[fc00::1]/hook')).toBe(false);
    expect(UrlUtils.validateUrl('http://[fe80::1]/hook')).toBe(false);
  });
});
