import { useState } from "react";
import type { CardTemplateId } from "@/lib/types";
import { Home } from "./Home";
import { MiniFlow } from "./MiniFlow";
import { OpenFlow } from "./OpenFlow";

type Screen = "home" | "write" | "open";

export function App({ templateId }: { templateId: CardTemplateId }) {
  const [screen, setScreen] = useState<Screen>("home");
  const home = () => setScreen("home");
  if (screen === "write") return <MiniFlow templateId={templateId} onHome={home} />;
  if (screen === "open") return <OpenFlow onHome={home} />;
  return <Home templateId={templateId} onWrite={() => setScreen("write")} onOpen={() => setScreen("open")} />;
}
