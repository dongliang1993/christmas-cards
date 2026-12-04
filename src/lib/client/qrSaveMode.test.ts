import { describe, expect, it } from "vitest";
import { qrSaveMode } from "./qrSaveMode";

const IPHONE_SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Mobile/15E148 Safari/604.1";
const IPHONE_WECHAT = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50(0x18003237) NetType/WIFI Language/zh_CN";
const ANDROID_CHROME = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const ANDROID_WECHAT = "Mozilla/5.0 (Linux; Android 14; V2309A) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/116.0.0.0 Mobile Safari/537.36 XWEB/1160065 MMWEBSDK/20231202 MMWEBID/1 MicroMessenger/8.0.47.2560(0x28002F30) WeChat/arm64 Weixin NetType/WIFI Language/zh_CN ABI/arm64";
const MAC_CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const IPAD_DESKTOP_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Safari/605.1.15";

describe("qrSaveMode", () => {
  it("sends WeChat (either OS) to long-press: it can neither share nor download", () => {
    expect(qrSaveMode({ ua: IPHONE_WECHAT, canShareFiles: true, touchPoints: 5 })).toBe("long-press");
    expect(qrSaveMode({ ua: ANDROID_WECHAT, canShareFiles: false, touchPoints: 5 })).toBe("long-press");
  });

  it("uses the share sheet on iPhone, where it offers Save Image", () => {
    expect(qrSaveMode({ ua: IPHONE_SAFARI, canShareFiles: true, touchPoints: 5 })).toBe("share");
  });

  it("treats an iPad reporting a Mac user agent as iOS", () => {
    expect(qrSaveMode({ ua: IPAD_DESKTOP_UA, canShareFiles: true, touchPoints: 5 })).toBe("share");
  });

  it("falls back to long-press on iOS without file sharing", () => {
    expect(qrSaveMode({ ua: IPHONE_SAFARI, canShareFiles: false, touchPoints: 5 })).toBe("long-press");
  });

  it("downloads on Android, whose share sheet often has no save option", () => {
    expect(qrSaveMode({ ua: ANDROID_CHROME, canShareFiles: true, touchPoints: 5 })).toBe("download");
  });

  it("downloads on a desktop, even a Mac that could share", () => {
    expect(qrSaveMode({ ua: MAC_CHROME, canShareFiles: true, touchPoints: 0 })).toBe("download");
    expect(qrSaveMode({ ua: IPAD_DESKTOP_UA, canShareFiles: true, touchPoints: 0 })).toBe("download");
  });
});
