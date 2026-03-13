import { PrismaClient } from "@prisma/client";
import { Session } from "@shopify/shopify-api";

import prisma from "../db.server";
import { Optional } from "../utils/optional";
import { getEncryptionService, EncryptionService } from "./encryption";

type SessionRow = {
  id: string;
  shop: string;
  state: string;
  isOnline: boolean;
  scope: string | null;
  expires: Date | null;
  accessToken: string;
  userId: bigint | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  accountOwner: boolean;
  locale: string | null;
  collaborator: boolean | null;
  emailVerified: boolean | null;
  refreshToken: string | null;
  refreshTokenExpires: Date | null;
};

export class SessionStorage {
  private encryption: EncryptionService;

  constructor(private readonly db: PrismaClient) {
    this.encryption = getEncryptionService();
  }

  async storeSession(session: Session): Promise<boolean> {
    const data = {
      id: session.id,
      shop: session.shop,
      state: session.state,
      isOnline: session.isOnline,
      scope: session.scope ?? null,
      expires: session.expires ?? null,
      accessToken: this.encryption.encrypt(session.accessToken ?? ""),
      userId: session.onlineAccessInfo?.associated_user?.id
        ? BigInt(session.onlineAccessInfo.associated_user.id)
        : null,
      firstName: session.onlineAccessInfo?.associated_user?.first_name ?? null,
      lastName: session.onlineAccessInfo?.associated_user?.last_name ?? null,
      email: session.onlineAccessInfo?.associated_user?.email ?? null,
      accountOwner:
        session.onlineAccessInfo?.associated_user?.account_owner ?? false,
      locale: session.onlineAccessInfo?.associated_user?.locale ?? null,
      collaborator:
        session.onlineAccessInfo?.associated_user?.collaborator ?? null,
      emailVerified:
        session.onlineAccessInfo?.associated_user?.email_verified ?? null,
      refreshToken: session.refreshToken
        ? this.encryption.encrypt(session.refreshToken)
        : null,
      refreshTokenExpires: session.refreshTokenExpires ?? null,
    };

    try {
      await this.db.session.upsert({
        where: { id: session.id },
        update: data,
        create: data,
      });
    } catch (err: any) {
      if (err?.code === "P2002") {
        await this.db.session.update({ where: { id: session.id }, data });
      } else {
        throw err;
      }
    }

    return true;
  }

  async loadSession(id: string): Promise<Session | undefined> {
    const row = await this.db.session.findUnique({ where: { id } });
    if (!row) return undefined;
    return this.toSession(row);
  }

  async deleteSession(id: string): Promise<boolean> {
    try {
      await this.db.session.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  }

  async deleteSessions(ids: string[]): Promise<boolean> {
    await this.db.session.deleteMany({ where: { id: { in: ids } } });
    return true;
  }

  async findSessionsByShop(shop: string): Promise<Session[]> {
    const rows = await this.db.session.findMany({ where: { shop } });
    return rows.map((row) => this.toSession(row));
  }

  async findUserBySessionId(sessionId: string): Promise<Optional<string>> {
    const row = await this.db.session.findUnique({
      where: { id: sessionId },
      select: { userId: true },
    });
    return row?.userId?.toString() ?? null;
  }

  private toSession(row: SessionRow): Session {
    const accessToken = this.decrypt(row.accessToken) ?? "";
    const refreshToken = row.refreshToken
      ? (this.decrypt(row.refreshToken) ?? undefined)
      : undefined;

    const data: ConstructorParameters<typeof Session>[0] = {
      id: row.id,
      shop: row.shop,
      state: row.state,
      isOnline: row.isOnline,
      scope: row.scope ?? undefined,
      expires: row.expires ?? undefined,
      accessToken,
      refreshToken,
      refreshTokenExpires: row.refreshTokenExpires ?? undefined,
    };

    if (row.userId) {
      data.onlineAccessInfo = {
        expires_in: 0,
        associated_user_scope: row.scope ?? "",
        associated_user: {
          id: Number(row.userId),
          first_name: row.firstName ?? "",
          last_name: row.lastName ?? "",
          email: row.email ?? "",
          account_owner: row.accountOwner,
          locale: row.locale ?? "",
          collaborator: row.collaborator ?? false,
          email_verified: row.emailVerified ?? false,
        },
      };
    }

    return new Session(data);
  }

  private decrypt(value: string): string | null {
    if (!value) return null;
    return this.encryption.decrypt(value) ?? value;
  }
}

export const sessionStorage = new SessionStorage(prisma);
