import type { Optional } from "../utils/optional";
import type { TokenData } from "./auth";

export enum RoomType {
  PublicRoom = "PublicRoom",
  FillingFormsRoom = "FillingFormsRoom",
  EditingRoom = "EditingRoom",
  ReviewRoom = "ReviewRoom",
  ReadOnlyRoom = "ReadOnlyRoom",
  CustomRoom = "CustomRoom",
}

export type DocSpaceFile = {
  id: number;
  title: string;
  fileExst: string;
  contentLength?: number;
  created?: string;
  updated?: string;
  webUrl: Optional<string>;
  viewUrl: Optional<string>;
  fileType?: number;
  folderId?: number;
  rootFolderType?: number;
  comment?: Optional<string>;
  thumbnailUrl?: Optional<string>;
};

export type DocSpaceRoom = {
  id: number;
  title: string;
  tags: string[];
};

export type CreateRoomParams = {
  title: string;
  roomType: RoomType;
  tags?: string[];
};

export type DocSpaceContext = {
  userId: string;
  token: TokenData;
  accessToken: string;
  tenantUrl: string;
  refreshToken: () => Promise<boolean>;
};
