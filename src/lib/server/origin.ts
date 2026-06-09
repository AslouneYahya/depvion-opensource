export function getAppOrigin(): string {
  const configured = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL)?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production") {
    throw new Error("APP_URL or NEXT_PUBLIC_APP_URL is required in production.");
  }
  return "http://localhost:3000";
}

export function sanitizeNextPath(value: string | null | undefined): string {
  if (!value) return "/dashboard";
  try {
    const decoded = decodeURIComponent(value);
    if (!decoded.startsWith("/") || decoded.startsWith("//")) return "/dashboard";
    if (decoded.includes("\r") || decoded.includes("\n")) return "/dashboard";
    return decoded;
  } catch {
    return "/dashboard";
  }
}
