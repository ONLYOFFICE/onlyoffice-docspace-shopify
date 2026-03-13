import prisma from "../db.server";

import { getEncryptionService } from "./encryption";

import { Optional } from "../utils/optional";
import { CONFIG } from "../config.server";

import type { TokenData } from "../types/auth";

type AuthenticationService = {
  findUser: (state: string) => Promise<
    | { valid: true; userId: string }
    | { valid: false; error: string }
  >;
  exchangeCode: (code: string) => Promise<Optional<{
    accessToken: string;
    refreshToken: Optional<string>;
    expiresAt: Optional<Date>;
    tokenType: Optional<string>;
    scope: Optional<string>;
  }>>;
  tokenExists: (userId: string) => Promise<{ exists: boolean }>;
  getToken: (userId: string) => Promise<Optional<TokenData>>;
  refreshToken: (userId: string, refreshToken: string) => Promise<Optional<TokenData>>;
  upsertToken: (token: {
    userId: string;
    state: string;
    accessToken: string;
    refreshToken: Optional<string>;
    expiresAt: Optional<Date>;
    tokenType: Optional<string>;
    scope: Optional<string>;
  }) => Promise<void>;
  deleteToken: (userId: string) => Promise<void>;
  createOAuthState: (userId: string, redirectUri: string) => Promise<string>;
  buildAuthUrl: (state: string) => string;
};

function decryptWithFallback(encryption: ReturnType<typeof getEncryptionService>, value: string | null): string | null {
  if (value == null || value === "") return null;
  const decrypted = encryption.decrypt(value);
  return decrypted ?? value;
}

const createAuthenticationService = (): AuthenticationService => {
  const encryption = getEncryptionService();
  return {
  findUser: async (state: string): Promise<
    | { valid: true; userId: string }
    | { valid: false; error: string }
  > => {
    const persistedState = await prisma.docSpaceState.findUnique({
      where: { state },
      select: { userId: true, expiresAt: true },
    });

    if (!persistedState)
      return { valid: false, error: "Invalid or expired state parameter" };

    if (persistedState.expiresAt < new Date()) {
      await prisma.docSpaceState.delete({ where: { state } });
      return { valid: false, error: "OAuth state expired. Please try again." };
    }

    return { valid: true, userId: persistedState.userId };
  },

  exchangeCode: async (code: string): Promise<Optional<{
    accessToken: string;
    refreshToken: Optional<string>;
    expiresAt: Optional<Date>;
    tokenType: Optional<string>;
    scope: Optional<string>;
  }>> => {
    const response = await fetch(CONFIG.docspace.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: CONFIG.docspace.redirectUri,
        client_id: CONFIG.docspace.clientId,
        client_secret: CONFIG.docspace.clientSecret,
      }),
    });

    if (!response.ok) return null;

    const data = await response.json();
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresAt: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : null,
      tokenType: data.token_type ?? null,
      scope: data.scope ?? null,
    };
  },

  tokenExists: async (userId: string): Promise<{ exists: boolean }> => {
    const token = await prisma.docSpaceToken.findUnique({
      where: { userId },
      select: { accessToken: true, refreshToken: true },
    });
    if (!token) return { exists: false };
    const access = decryptWithFallback(encryption, token.accessToken);
    const refresh = decryptWithFallback(encryption, token.refreshToken);
    return { exists: !!(access && refresh) };
  },

  getToken: async (userId: string): Promise<Optional<TokenData>> => {
    const token = await prisma.docSpaceToken.findUnique({
      where: { userId },
      select: { accessToken: true, refreshToken: true, expiresAt: true, tokenType: true, scope: true },
    });

    if (!token?.accessToken) return null;
    const accessToken = decryptWithFallback(encryption, token.accessToken);
    if (!accessToken) return null;

    return {
      accessToken,
      refreshToken: decryptWithFallback(encryption, token.refreshToken),
      expiresAt: token.expiresAt,
      tokenType: token.tokenType,
      scope: token.scope,
    };
  },

  refreshToken: async (userId: string, refreshToken: string): Promise<Optional<TokenData>> => {
    const response = await fetch(CONFIG.docspace.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: CONFIG.docspace.clientId,
        client_secret: CONFIG.docspace.clientSecret,
      }),
    });

    if (!response.ok) return null;

    const data = await response.json();
    const expiresAt = data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : null;
    const newRefresh = data.refresh_token || refreshToken;

    await prisma.docSpaceToken.update({
      where: { userId },
      data: {
        accessToken: encryption.encrypt(data.access_token),
        refreshToken: encryption.encrypt(newRefresh),
        expiresAt,
        tokenType: data.token_type || "Bearer",
        scope: data.scope || null,
        updatedAt: new Date(),
      },
    });

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || refreshToken,
      expiresAt,
      tokenType: data.token_type || "Bearer",
      scope: data.scope || null,
    };
  },

  upsertToken: async ({
    userId,
    state,
    accessToken,
    refreshToken,
    expiresAt,
    tokenType,
    scope,
  }: {
    userId: string;
    state: string;
    accessToken: string;
    refreshToken: Optional<string>;
    expiresAt: Optional<Date>;
    tokenType: Optional<string>;
    scope: Optional<string>;
  }): Promise<void> => {
    const encryptedAccess = encryption.encrypt(accessToken);
    const encryptedRefresh = refreshToken != null ? encryption.encrypt(refreshToken) : null;
    await Promise.all([
      prisma.docSpaceToken.upsert({
        where: { userId },
        update: {
          accessToken: encryptedAccess,
          refreshToken: encryptedRefresh,
          expiresAt,
          tokenType: tokenType || "Bearer",
          scope,
          updatedAt: new Date(),
        },
        create: {
          userId,
          accessToken: encryptedAccess,
          refreshToken: encryptedRefresh,
          expiresAt,
          tokenType: tokenType || "Bearer",
          scope,
        },
      }),
      prisma.docSpaceState.delete({ where: { state } }),
    ]);
  },

  deleteToken: async (userId: string): Promise<void> => {
    await prisma.docSpaceToken.delete({ where: { userId } }).catch(() => {});
  },

  createOAuthState: async (userId: string, redirectUri: string): Promise<string> => {
    const state = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + CONFIG.oauth.stateExpiryMs);

    await prisma.docSpaceState.deleteMany({ where: { userId } });
    await prisma.docSpaceState.create({
      data: { state, userId, redirectUri, expiresAt },
    });

    return state;
  },

  buildAuthUrl: (state: string): string => {
    const params = new URLSearchParams({
      response_type: "code",
      client_id: CONFIG.docspace.clientId,
      redirect_uri: CONFIG.docspace.redirectUri,
      scope: CONFIG.docspace.scope,
      state,
    });
    return `${CONFIG.docspace.authorizeUrl}?${params}`;
  },
  };
};

const authenticationService = createAuthenticationService();

export const getAuthenticationService = (): AuthenticationService => authenticationService;
