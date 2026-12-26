# Webhook URL Security

The plugin validates a webhook URL before sending a request. The current policy
rejects unsupported schemes and several common local or private network targets.
The validation is implemented in [`UrlUtils.validateUrl`](../src/utils/UrlUtils.ts)
and called by [`WebhookService.sendContent`](../src/services/WebhookService.ts).

## URL policy

Only `http:` and `https:` URLs are accepted. The validator rejects malformed
URLs and the following targets:

- `localhost` and names ending in `.localhost`
- IPv4 addresses in `0.0.0.0/8`, `10.0.0.0/8`, `127.0.0.0/8`,
  `169.254.0.0/16`, `172.16.0.0/12`, `192.168.0.0/16`, and
  `100.64.0.0/10`
- The IPv6 unspecified and loopback addresses (`::` and `::1`)
- IPv6 unique-local addresses recognized by the `fc` and `fd` prefixes
- IPv6 link-local addresses recognized by the `fe80:` prefix

The check is performed on the URL hostname before the plugin sends the request.
It is intended to block common direct attempts to target a local service,
private network, or link-local metadata endpoint.

## Limitations

This validation is a best-effort blocklist, not a complete SSRF defense or a
guarantee that a webhook target is publicly reachable:

- Hostnames are not resolved to IP addresses. A public-looking hostname that
  resolves to a private, loopback, or link-local address is not detected.
- DNS rebinding is not detected.
- Redirect destinations are not checked again by `UrlUtils.validateUrl`; only
  the configured starting URL is validated here.
- The validator does not currently reject every reserved or multicast address,
  nor every possible IPv6 representation of a restricted IPv4 address.

Use webhook URLs only for endpoints you trust. Do not treat this validation as
a network boundary or as protection against a malicious DNS configuration.

## Tests

[`UrlUtils.test.ts`](../tests/UrlUtils.test.ts) covers accepted public HTTP and
HTTPS examples, malformed URLs and unsupported schemes, localhost and loopback,
private and link-local IPv4 addresses, and unique-local and link-local IPv6
addresses.
