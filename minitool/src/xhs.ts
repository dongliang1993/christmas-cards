/**
 * The container's platform API (window.xhs.miniTool), feature-detected.
 * Every call reports a plain result instead of throwing, so the UI can say
 * what happened; outside the app (a desktop browser) nothing is faked.
 */
interface MiniToolError {
  errMsg?: string;
  errCode?: number;
}

interface MiniTool {
  writeTempFile?(o: { data: string }): Promise<{ filePath: string }>;
  saveImageToPhotosAlbum?(o: { filePath: string }): Promise<unknown>;
  postNote?(o: {
    title?: string;
    content?: string;
    pageType?: "photo_publish";
    mediaInfo: { image_resources: { url: string }[] };
  }): Promise<unknown>;
}

declare global {
  interface Window {
    xhs?: { miniTool?: MiniTool };
  }
}

export type XhsResult = { ok: true } | { ok: false; reason: string };

function miniTool(): MiniTool | null {
  return (window.xhs && window.xhs.miniTool) || null;
}

const NOT_IN_APP = "请在小红书 App 里打开这个小工具";

function describe(error: unknown): string {
  const e = (error || {}) as MiniToolError;
  return e.errMsg || (error instanceof Error ? error.message : "操作没有完成");
}

/** A large data URI goes through a temp file, as the platform recommends. */
async function toFilePath(mt: MiniTool, dataUrl: string): Promise<string> {
  if (typeof mt.writeTempFile !== "function") return dataUrl;
  const { filePath } = await mt.writeTempFile({ data: dataUrl });
  return filePath;
}

export async function saveToAlbum(dataUrl: string): Promise<XhsResult> {
  const mt = miniTool();
  if (!mt || typeof mt.saveImageToPhotosAlbum !== "function") return { ok: false, reason: NOT_IN_APP };
  try {
    await mt.saveImageToPhotosAlbum({ filePath: await toFilePath(mt, dataUrl) });
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: describe(error) };
  }
}

export async function publishNote(dataUrl: string, title: string, content: string): Promise<XhsResult> {
  const mt = miniTool();
  if (!mt || typeof mt.postNote !== "function") return { ok: false, reason: NOT_IN_APP };
  try {
    await mt.postNote({
      title: title.slice(0, 20),
      content: content.slice(0, 1000),
      pageType: "photo_publish",
      mediaInfo: { image_resources: [{ url: await toFilePath(mt, dataUrl) }] },
    });
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: describe(error) };
  }
}
