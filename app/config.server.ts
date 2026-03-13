function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function optionalEnv(name: string, defaultValue: string): string {
  return process.env[name] || defaultValue;
}

export const CONFIG = {
  encryptionKey: requireEnv("ENCRYPTION_KEY"),

  docspace: {
    clientId: requireEnv("DOCSPACE_CLIENT_ID"),
    clientSecret: requireEnv("DOCSPACE_CLIENT_SECRET"),
    redirectUri: requireEnv("DOCSPACE_REDIRECT_URI"),
    webhookSecret: process.env.DOCSPACE_WEBHOOK_SECRET ?? "",

    tokenUrl: optionalEnv(
      "DOCSPACE_TOKEN_URL",
      "https://oauth.onlyoffice.com/oauth2/token",
    ),
    authorizeUrl: optionalEnv(
      "DOCSPACE_AUTHORIZE_URL",
      "https://oauth.onlyoffice.com/oauth2/authorize",
    ),
    scope: optionalEnv(
      "DOCSPACE_SCOPE",
      "files:write files:read rooms:read accounts.self:read rooms:write",
    ),
  },

  oauth: {
    stateExpiryMs: 10 * 60 * 1000,
  },
};
