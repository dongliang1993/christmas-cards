import { useEffect } from "react";
import { CARD_ASSETS } from "@/lib/cardAssets";
import { hideChristmasLoading } from "@/lib/loadingVeil";
import type { CardTemplateId } from "@/lib/types";
import { toPackagePath } from "./shims";

/** The two ways in: write a letter, or open one a friend sent as a picture. */
export function Home({ templateId, onWrite, onOpen }: { templateId: CardTemplateId; onWrite(): void; onOpen(): void }) {
  useEffect(() => hideChristmasLoading(), []);
  return (
    <main className="minitool-page flex h-full w-full flex-col items-center justify-center gap-6 bg-[#fbfaf9] px-8 select-none">
      <img
        src={toPackagePath(CARD_ASSETS[templateId].coverSrc)}
        alt=""
        className="w-44 rounded-md shadow-[0_16px_40px_rgba(40,30,20,0.18)]"
      />
      <div className="text-center">
        <h1 className="text-xl font-semibold tracking-wider text-stone-900">圣诞信</h1>
        <p className="mt-1 text-sm text-stone-500">写一张 3D 纸雕贺卡，封上火漆寄给 TA</p>
      </div>
      <div className="flex w-full max-w-xs flex-col gap-2.5">
        <button type="button" onClick={onWrite} className="rounded-xl bg-stone-900 py-3 text-sm font-semibold text-white">
          写一封信
        </button>
        <button type="button" onClick={onOpen} className="rounded-xl border border-stone-300 bg-white py-3 text-sm font-medium text-stone-800">
          拆一封信
        </button>
      </div>
    </main>
  );
}
