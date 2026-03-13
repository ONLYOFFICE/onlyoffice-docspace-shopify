import type { Optional } from "../utils/optional";

export type TokenData = {
  accessToken: string;
  refreshToken: Optional<string>;
  expiresAt: Optional<Date>;
  tokenType: Optional<string>;
  scope: Optional<string>;
};
