import { useEffect, useReducer, useState } from "react";
import { EditorShell } from "@/components/editor/EditorShell";
import { EnvelopeScene } from "@/components/envelope/EnvelopeScene";
import { CARD_ASSETS } from "@/lib/cardAssets";
import { ChevronLeft } from "lucide-react";
import { createEditorState, createInitialDraft, editorReducer, toLetterDraft } from "@/lib/editor/editorState";
import { letterDraftSchema } from "@/lib/letter/schema";
import { hideChristmasLoading } from "@/lib/loadingVeil";
import type { CardTemplateId } from "@/lib/types";
import { encodeLetter, LETTER_CODE_MAX_BYTES } from "./letterCode";
import { cardText, renderPoster } from "./poster";
import { publishNote, saveToAlbum, type XhsResult } from "./xhs";

type Step = "make" | "seal" | "share";

/**
 * 做卡 → 封蜡 → 存图 / 发笔记. The web app's send-a-link step needs a
 * server; offline, the finished card leaves as an image instead.
 */
export function MiniFlow({ templateId, onHome }: { templateId: CardTemplateId; onHome(): void }) {
  const [state, dispatch] = useReducer(editorReducer, undefined, () => createEditorState(createInitialDraft(templateId)));
  const [step, setStep] = useState<Step>("make");
  const [askName, setAskName] = useState(0);
  const [poster, setPoster] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The letter code the poster will carry, fixed when the card goes into the envelope. */
  const [code, setCode] = useState<Uint8Array | null>(null);
  const draft = state.draft;
  // The editor shows its own progress; the boot veil only covers the JS download.
  useEffect(() => hideChristmasLoading(), []);

  const toSeal = () => {
    if (draft.recipientName.trim() === "") return setAskName((n) => n + 1);
    const letter = toLetterDraft(draft);
    const parsed = letterDraftSchema.safeParse(letter);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "还有内容没填好");
    const bytes = encodeLetter(letter);
    // Checked here, not at the recipient's end: an overfull code would be unreadable.
    if (bytes.length > LETTER_CODE_MAX_BYTES) return setError("这封信写得太长，信件码装不下了，删减一些文字或贴纸再试");
    setError(null);
    setCode(bytes);
    setStep("seal");
  };

  const sealed = async () => {
    setStep("share");
    if (!code) return setNotice("图片没能生成");
    try {
      setPoster(await renderPoster(draft, code));
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "图片没能生成");
    }
  };

  const run = async (action: () => Promise<XhsResult>, done: string) => {
    setBusy(true);
    const result = await action();
    setBusy(false);
    setNotice(result.ok ? done : result.reason);
  };

  return (
    <main className="minitool-page flex h-full w-full flex-col overflow-hidden bg-[#fbfaf9] select-none">
      <header className="flex shrink-0 items-center gap-3 border-b border-stone-200 px-3 py-2.5">
        <button type="button" onClick={onHome} className="flex items-center gap-1 text-sm font-semibold text-stone-900">
          <ChevronLeft className="h-4 w-4" /> 圣诞信
        </button>
        <span className="mx-auto text-xs text-stone-500">{step === "make" ? "做卡" : step === "seal" ? "长按盖上火漆" : "寄出去"}</span>
        {step === "make" ? (
          <button type="button" onClick={toSeal} className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-medium text-white">
            下一步
          </button>
        ) : (
          <button type="button" onClick={() => { setStep("make"); setPoster(null); setNotice(null); }} className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700">
            再改改
          </button>
        )}
      </header>
      {error && step === "make" && (
        <p role="alert" className="shrink-0 bg-red-50 px-3 py-1.5 text-center text-xs text-red-600">
          {error}
        </p>
      )}

      <div className="relative min-h-0 flex-1">
        {step === "make" && <EditorShell state={state} dispatch={dispatch} initialTool="text" askName={askName} />}
        {step === "seal" && (
          <EnvelopeScene
            mode="seal"
            envelopeColor={draft.envelopeColor}
            seal={draft.seal}
            coverSrc={CARD_ASSETS[draft.templateId].coverSrc}
            paper={draft.paper}
            onSealed={sealed}
            onFirstFrame={hideChristmasLoading}
          />
        )}
        {step === "share" && (
          <div className="flex h-full flex-col items-center justify-center gap-4 overflow-y-auto p-4">
            {poster ? <img src={poster} alt="贺卡图片" className="max-h-[60%] rounded-lg shadow-lg" /> : <p className="text-sm text-stone-500">正在生成图片…</p>}
            <div className="flex w-full max-w-xs flex-col gap-2">
              <button type="button" disabled={!poster || busy} onClick={() => poster && run(() => publishNote(poster, `给${draft.recipientName}的圣诞信`, cardText(draft)), "已打开发布页")} className="rounded-xl bg-[#ff2442] py-3 text-sm font-semibold text-white disabled:opacity-40">
                发成笔记
              </button>
              <button type="button" disabled={!poster || busy} onClick={() => poster && run(() => saveToAlbum(poster), "已保存到相册")} className="rounded-xl border border-stone-300 bg-white py-3 text-sm font-medium text-stone-800 disabled:opacity-40">
                保存到相册
              </button>
            </div>
            {notice && <p role="status" className="text-center text-xs text-stone-500">{notice}</p>}
          </div>
        )}
      </div>
    </main>
  );
}
