const INVALID_CHARS = /[/\\:*?"<>|\x00-\x1F\x7F]/g;
const LEADING_TRAILING_DOTS_SPACES = /^[\s.]+|[\s.]+$/g;
const MAX_FILENAME_LENGTH = 255;
const DEFAULT_FILENAME = "Untitled";

export const ALLOWED_EXTENSIONS = ["docx", "xlsx", "pptx"] as const;

export const FileSanitizer = {
  sanitize(filename: string): string {
    if (!filename || typeof filename !== "string") return DEFAULT_FILENAME;

    const sanitized = filename
      .replace(INVALID_CHARS, "")
      .replace(LEADING_TRAILING_DOTS_SPACES, "")
      .slice(0, MAX_FILENAME_LENGTH);

    return sanitized || DEFAULT_FILENAME;
  },

  getExtension(filename: string): string {
    return filename.split(".").pop()?.toLowerCase() ?? "";
  },

  hasValidExtension(filename: string, allowedExtensions: readonly string[]): boolean {
    const ext = this.getExtension(filename);
    return allowedExtensions.includes(ext);
  },
};
