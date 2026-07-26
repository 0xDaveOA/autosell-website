/** Server-only X (Twitter) auto-post configuration. OAuth 1.0a user context. */

export function isXAutoPostEnabled(): boolean {
  return process.env.X_AUTO_POST_ENABLED === "true";
}

export function getXApiKey(): string | null {
  const v = process.env.X_API_KEY?.trim();
  return v || null;
}

export function getXApiSecret(): string | null {
  const v = process.env.X_API_SECRET?.trim();
  return v || null;
}

export function getXAccessToken(): string | null {
  const v = process.env.X_ACCESS_TOKEN?.trim();
  return v || null;
}

export function getXAccessSecret(): string | null {
  const v = process.env.X_ACCESS_SECRET?.trim();
  return v || null;
}

export function isXAutoPostConfigured(): boolean {
  return Boolean(
    isXAutoPostEnabled() &&
      getXApiKey() &&
      getXApiSecret() &&
      getXAccessToken() &&
      getXAccessSecret()
  );
}
