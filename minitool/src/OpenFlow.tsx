import { useEffect, useRef, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { ChristmasCard3D } from "@/components/ChristmasCard3D";
import { EnvelopeScene } from "@/components/envelope/EnvelopeScene";
import { CARD_ASSETS } from "@/lib/cardAssets";
import type { LetterDraft } from "@/lib/letter/model";
import { hideChristmasLoading } from "@/lib/loadingVeil";
import type { CardTemplateId } from "@/lib/types";
import { readLetterFromImage } from "./readCode";

/** Only the cards whose art is in the package can be drawn here. */
function shippedTemplate(id: CardTemplateId): CardTemplateId {
  const shipped = __MINITOOL_CARDS__ as readonly string[];
  return (shipped.includes(id) ? id : shipped[0]) as CardTemplateId;
}

/**
 * 拆一封信: pick the poster from the album, read its letter code, then the
 * recipient's moment from the web app: break the seal, the card comes out.
 */
export function OpenFlow({ onHome }: { onHome(): void }) {
  const input = useRef<HTMLInputElement | null>(null);
  const [letter, setLetter] = useState<LetterDraft | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  const [cardReady, setCardReady] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => hideChristmasLoading(), []);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setReading(true);
    setError(null);
    const result = await readLetterFromImage(file);
    setReading(false);
    if (result.ok) setLetter({ ...result.letter, templateId: shippedTemplate(result.letter.templateId) });
    else setError(result.reason);
  };

  if (!letter) {
    return (
      <main className="minitool-page flex h-full w-full flex-col bg-[#fbfaf9] select-none">
        <header className="flex shrink-0 items-center gap-2 border-b border-stone-200 px-3 py-2.5">
          <button type="button" onClick={onHome} className="flex items-center gap-1 text-sm font-semibold text-stone-900">
            <ChevronLeft className="h-4 w-4" /> 圣诞信
          </button>
        </header>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
          <h1 className="text-lg font-semibold text-stone-900">拆一封信</h1>
          <p className="text-sm leading-relaxed text-stone-500">
            选择朋友发给你的那张贺卡图片，
            <br />
            图片底部带着「拆开这封信」的二维码。
          </p>
          <button
            type="button"
            disabled={reading}
            onClick={() => input.current && input.current.click()}
            className="mt-2 w-full max-w-xs rounded-xl bg-stone-900 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {reading ? "正在拆信…" : "从相册选择图片"}
          </button>
          {error && (
            <p role="alert" className="text-xs leading-relaxed text-red-600">
              {error}
            </p>
          )}
          <input
            ref={input}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.currentTarget.files ? e.currentTarget.files[0] : undefined;
              e.currentTarget.value = "";
              void pick(file);
            }}
          />
        </div>
      </main>
    );
  }

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#fbfaf9] select-none">
      {/* The envelope stays over the card until the card underneath has drawn. */}
      {(!broken || !cardReady) && (
        <div className="absolute inset-0 z-10">
          <EnvelopeScene
            mode="open"
            envelopeColor={letter.envelopeColor}
            seal={letter.seal}
            coverSrc={CARD_ASSETS[letter.templateId].coverSrc}
            paper={letter.paper}
            onOpened={() => setBroken(true)}
          />
        </div>
      )}
      {broken && (
        <ChristmasCard3D
          templateId={letter.templateId}
          message=""
          signature=""
          isOpen={open}
          isPaused={false}
          flyIn={false}
          elements={letter.elements}
          paper={letter.paper}
          onToggleOpen={() => setOpen((v) => !v)}
          onFirstFrame={() => setCardReady(true)}
        />
      )}
      {broken && cardReady && (
        <button
          type="button"
          onClick={onHome}
          className="minitool-float absolute left-3 z-20 flex items-center gap-1 rounded-full bg-white/85 px-3 py-1.5 text-xs font-medium text-stone-700 shadow-sm ring-1 ring-stone-200"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> 我也写一封
        </button>
      )}
    </main>
  );
}
