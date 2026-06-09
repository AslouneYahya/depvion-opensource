import { lookup } from "dns/promises";
import { isIP } from "net";

const OUTBOUND_TIMEOUT_MS = 10_000;

function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split(".").map((p) => Number.parseInt(p, 10));
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p))) return true;
  const [a, b] = parts;
  return (
    a === 10 ||
    a === 127 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254) ||
    a === 0 ||
    a >= 224
  );
}

function isPrivateIPv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  return (
    normalized === "::1" ||
    normalized === "::" ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe80:") ||
    normalized.startsWith("::ffff:127.") ||
    normalized.startsWith("::ffff:10.") ||
    normalized.startsWith("::ffff:192.168.")
  );
}

function isPrivateAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return isPrivateIPv4(address);
  if (family === 6) return isPrivateIPv6(address);
  return true;
}

function isLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return (
    host === "localhost" ||
    host === "localhost.localdomain" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  );
}

export async function assertPublicWebhookUrl(rawUrl: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("webhookUrl must be a valid URL");
  }

  if (url.protocol !== "https:") {
    throw new Error("webhookUrl must use https");
  }
  if (url.username || url.password) {
    throw new Error("webhookUrl must not include credentials");
  }
  if (isLocalHostname(url.hostname)) {
    throw new Error("webhookUrl must not target local or private hosts");
  }

  const literalFamily = isIP(url.hostname);
  if (literalFamily !== 0) {
    if (isPrivateAddress(url.hostname)) {
      throw new Error("webhookUrl must not target private IP addresses");
    }
    return url;
  }

  const addresses = await lookup(url.hostname, { all: true, verbatim: false });
  if (addresses.length === 0 || addresses.some((entry) => isPrivateAddress(entry.address))) {
    throw new Error("webhookUrl must resolve only to public IP addresses");
  }

  return url;
}

export async function postWebhookJson(
  rawUrl: string,
  payload: unknown
): Promise<Response> {
  const url = await assertPublicWebhookUrl(rawUrl);
  return fetch(url.toString(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    redirect: "error",
    signal: AbortSignal.timeout(OUTBOUND_TIMEOUT_MS),
  });
}
