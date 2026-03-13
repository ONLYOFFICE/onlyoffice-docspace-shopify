import { authenticate } from "../shopify.server";
import { getAuthenticationService } from "./oauth";

import { sessionStorage } from "./session";

import { JwtDecoder } from "../utils/jwt";
import { Optional } from "../utils/optional";

import {
  RoomType,
  type DocSpaceFile,
  type DocSpaceRoom,
  type CreateRoomParams,
  type DocSpaceContext,
} from "../types/docspace";

type ContextResult =
  | { ok: true; context: DocSpaceContext }
  | { ok: false; error: string; status: number };

type DocSpaceService = {
  withAutoRefresh: <T>(ctx: DocSpaceContext, operation: (accessToken: string, tenantUrl: string) => Promise<T | null>) => Promise<T | null>;
  resolveContext: (request: Request) => Promise<ContextResult>;
  extractTenantUrl: (accessToken: string) => Optional<string>;
  createFile: (tenantUrl: string, roomId: string | number, title: string, accessToken: string) => Promise<Optional<DocSpaceFile>>;
  uploadFile: (tenantUrl: string, roomId: string | number, file: File, accessToken: string) => Promise<Optional<DocSpaceFile>>;
  deleteFile: (tenantUrl: string, fileId: number, accessToken: string) => Promise<boolean>;
  createRoom: (tenantUrl: string, params: CreateRoomParams, accessToken: string) => Promise<Optional<DocSpaceRoom>>;
  getFiles: (tenantUrl: string, roomId: number, accessToken: string, options?: { startIndex?: number; count?: number }) => Promise<{ files: DocSpaceFile[]; total: number }>;
  getTags: (tenantUrl: string, accessToken: string) => Promise<string[]>;
  tagExists: (tenantUrl: string, tag: string, accessToken: string) => Promise<boolean>;
  findRoomByTag: (tenantUrl: string, tag: string, accessToken: string) => Promise<Optional<DocSpaceRoom>>;
  findRoomByTitle: (tenantUrl: string, title: string, tag: string, accessToken: string) => Promise<Optional<DocSpaceRoom>>;
  findRoom: (tenantUrl: string, tag: string, fallbackTitle: string, accessToken: string) => Promise<Optional<DocSpaceRoom>>;
};

const createDocSpaceService = (): DocSpaceService => {
  const _fetch = (url: string, accessToken: string, options: RequestInit = {}): Promise<Response> => {
    return fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
  };

  const service: DocSpaceService = {
    extractTenantUrl: (accessToken: string): Optional<string> => {
      try {
        return JwtDecoder.extractTenant(accessToken);
      } catch {
        return null;
      }
    },

    createFile: async (
      tenantUrl: string,
      roomId: string | number,
      title: string,
      accessToken: string,
    ): Promise<Optional<DocSpaceFile>> => {
      const response = await _fetch(
        `${tenantUrl}/api/2.0/files/${roomId}/file`,
        accessToken,
        {
          method: "POST",
          body: JSON.stringify({ title }),
        },
      );

      if (!response.ok) return null;

      const data = await response.json();
      const file = data.response ?? data;

      return {
        id: file.id,
        title: file.title,
        fileExst: file.fileExst,
        webUrl: file.webUrl ?? null,
        viewUrl: file.viewUrl ?? null,
      };
    },

    uploadFile: async (
      tenantUrl: string,
      roomId: string | number,
      file: File,
      accessToken: string,
    ): Promise<Optional<DocSpaceFile>> => {
      const formData = new FormData();
      formData.append("file", file, file.name);

      const response = await fetch(`${tenantUrl}/api/2.0/files/${roomId}/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
        body: formData,
      });

      if (!response.ok) return null;

      const data = await response.json();
      const uploaded = data.response ?? data;
      const fileInfo = Array.isArray(uploaded) ? uploaded[0] : uploaded;

      return {
        id: fileInfo.id,
        title: fileInfo.title,
        fileExst: fileInfo.fileExst,
        webUrl: fileInfo.webUrl ?? null,
        viewUrl: fileInfo.viewUrl ?? null,
      };
    },

    deleteFile: async (
      tenantUrl: string,
      fileId: number,
      accessToken: string,
    ): Promise<boolean> => {
      const response = await _fetch(
        `${tenantUrl}/api/2.0/files/file/${fileId}`,
        accessToken,
        {
          method: "DELETE",
          body: JSON.stringify({ deleteAfter: false, immediately: true }),
        },
      );

      if (!response.ok) return false;

      return true;
    },

    createRoom: async (
      tenantUrl: string,
      params: CreateRoomParams,
      accessToken: string,
    ): Promise<Optional<DocSpaceRoom>> => {
      const response = await _fetch(
        `${tenantUrl}/api/2.0/files/rooms`,
        accessToken,
        {
          method: "POST",
          body: JSON.stringify(params),
        },
      );

      if (!response.ok) return null;

      const data = await response.json();
      const room = data.response ?? data;

      return {
        id: room.id,
        title: room.title,
        tags: room.tags ?? [],
      };
    },

    getFiles: async (
      tenantUrl: string,
      roomId: number,
      accessToken: string,
      options: { startIndex?: number; count?: number } = {},
    ): Promise<{ files: DocSpaceFile[]; total: number }> => {
      const { startIndex = 0, count = 10 } = options;
      const response = await _fetch(
        `${tenantUrl}/api/2.0/files/${roomId}?startIndex=${startIndex}&count=${count}&filterType=FilesOnly`,
        accessToken,
        { method: "GET" },
      );

      if (!response.ok) return { files: [], total: 0 };

      const data = await response.json();
      const resp = data.response ?? data;
      const rawFiles = resp.files ?? [];
      const total = resp.total ?? resp.count ?? rawFiles.length;

      const files: DocSpaceFile[] = rawFiles.map((f: any) => {
        let webUrl = f.webUrl ?? null;
        if (webUrl) {
          try {
            const u = new URL(webUrl);
            u.searchParams.delete("version");
            webUrl = u.toString();
          } catch {
          }
        }

        return {
          id: f.id,
          title: f.title,
          fileExst: f.fileExst,
          contentLength: f.contentLength,
          created: f.created,
          updated: f.updated,
          webUrl,
          viewUrl: f.viewUrl ?? null,
          fileType: f.fileType,
          folderId: f.folderId,
          rootFolderType: f.rootFolderType,
          comment: f.comment ?? null,
          thumbnailUrl: f.thumbnailUrl ?? null,
        };
      });

      return { files, total };
    },

    getTags: async (tenantUrl: string, accessToken: string): Promise<string[]> => {
      const response = await _fetch(
        `${tenantUrl}/api/2.0/files/tags`,
        accessToken,
        { method: "GET" },
      );

      if (!response.ok) return [];

      const data = await response.json();
      const tags = data.response ?? data ?? [];
      const tagArray = Array.isArray(tags) ? tags : [];

      return tagArray.map((t: any) => (typeof t === "string" ? t : t.name ?? t.title ?? ""));
    },

    tagExists: async (tenantUrl: string, tag: string, accessToken: string): Promise<boolean> => {
      const tags = await service.getTags(tenantUrl, accessToken);
      return tags.includes(tag);
    },

    findRoomByTag: async (
      tenantUrl: string,
      tag: string,
      accessToken: string,
    ): Promise<Optional<DocSpaceRoom>> => {
      const tagsJson = encodeURIComponent(JSON.stringify([tag]));
      const response = await _fetch(
        `${tenantUrl}/api/2.0/files/rooms?tags=${tagsJson}&count=1`,
        accessToken,
        { method: "GET" },
      );

      if (!response.ok) return null;

      const data = await response.json();
      const folders = data.response?.folders ?? data.folders ?? [];

      if (folders.length === 0) return null;

      const room = folders[0];
      return {
        id: room.id,
        title: room.title,
        tags: room.tags ?? [],
      };
    },

    findRoomByTitle: async (
      tenantUrl: string,
      title: string,
      tag: string,
      accessToken: string,
    ): Promise<Optional<DocSpaceRoom>> => {
      const response = await _fetch(
        `${tenantUrl}/api/2.0/files/rooms?searchInContent=false&search=${encodeURIComponent(title)}`,
        accessToken,
        { method: "GET" },
      );

      if (!response.ok) return null;

      const data = await response.json();
      const folders = data.response?.folders ?? data.folders ?? [];

      for (const folder of folders) {
        const folderTags = folder.tags ?? [];
        if (folderTags.includes(tag)) {
          return {
            id: folder.id,
            title: folder.title,
            tags: folderTags,
          };
        }
      }

      return null;
    },

    findRoom: async (
      tenantUrl: string,
      tag: string,
      fallbackTitle: string,
      accessToken: string,
    ): Promise<Optional<DocSpaceRoom>> => {
      const room = await service.findRoomByTag(tenantUrl, tag, accessToken);
      if (room) return room;
      return service.findRoomByTitle(tenantUrl, fallbackTitle, tag, accessToken);
    },

    resolveContext: async (request: Request): Promise<ContextResult> => {
      const authenticationService = getAuthenticationService();

      const { session } = await authenticate.admin(request);

      const userId = await sessionStorage.findUserBySessionId(session.id);
      if (!userId)
        return { ok: false, error: "User not found", status: 401 };

      const token = await authenticationService.getToken(userId);
      if (!token)
        return { ok: false, error: "DocSpace not connected", status: 401 };

      let accessToken = token.accessToken;
      let tenantUrl = service.extractTenantUrl(accessToken);
      if (!tenantUrl)
        return { ok: false, error: "Could not determine DocSpace tenant", status: 500 };

      const refreshToken = async (): Promise<boolean> => {
        if (!token.refreshToken) return false;
        const refreshed = await authenticationService.refreshToken(userId, token.refreshToken);
        if (!refreshed) return false;
        accessToken = refreshed.accessToken;
        tenantUrl = service.extractTenantUrl(accessToken) ?? tenantUrl;
        return true;
      };

      return {
        ok: true,
        context: {
          userId,
          token,
          get accessToken() { return accessToken; },
          get tenantUrl() { return tenantUrl!; },
          refreshToken,
        },
      };
    },

    withAutoRefresh: async <T>(
      ctx: DocSpaceContext,
      operation: (accessToken: string, tenantUrl: string) => Promise<T | null>,
    ): Promise<T | null> => {
      let result = await operation(ctx.accessToken, ctx.tenantUrl);
      if (!result && ctx.token.refreshToken) {
        const refreshed = await ctx.refreshToken();
        if (refreshed) {
          result = await operation(ctx.accessToken, ctx.tenantUrl);
        }
      }
      return result;
    },
  };

  return service;
};

const docSpaceService = createDocSpaceService();

export const getDocSpaceService = (): DocSpaceService => docSpaceService;
