import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import i18n from "./i18n";
import { AlertTriangle } from "lucide-react";
import type { Settings } from "@shared/types";
import { bridge } from "./lib/bridge";
import { initTheme } from "./lib/theme";
import { Button, Logo, Spinner } from "./components/ui";
import Onboarding from "./screens/onboarding/Onboarding";
import Lab from "./screens/Lab";
import { TitleBar } from "./components/chrome";

type Phase =
  | { name: "loading" }
  | { name: "onboarding"; settings: Settings }
  | { name: "starting" }
  | { name: "home"; backendUrl: string; settings: Settings }
  | { name: "backend-error"; detail: string };

export default function App() {
  const [phase, setPhase] = useState<Phase>({ name: "loading" });

  const startEngine = useCallback(async () => {
    setPhase({ name: "starting" });
    const [state, settings] = await Promise.all([bridge.startBackend(), bridge.getSettings()]);
    if (state.status === "running") setPhase({ name: "home", backendUrl: state.url, settings });
    else setPhase({ name: "backend-error", detail: state.status === "error" ? state.detail : "" });
  }, []);

  useEffect(() => {
    bridge.getSettings().then((s) => {
      initTheme(s.theme);
      if (s.language) i18n.changeLanguage(s.language);
      if (s.language && s.installDir && s.runtimeReady) startEngine();
      else setPhase({ name: "onboarding", settings: s });
    });
  }, [startEngine]); // runs once: the hook's i18n object changes with the language, which would restart the engine

  switch (phase.name) {
    case "loading":
      return null;
    case "onboarding":
      return <Onboarding initial={phase.settings} onDone={startEngine} />;
    case "starting":
      return <Starting />;
    case "backend-error":
      return <BackendError detail={phase.detail} onRetry={startEngine} />;
    case "home":
      return <Lab backendUrl={phase.backendUrl} settings={phase.settings} />;
  }
}

function Starting() {
  const { t } = useTranslation();
  return (
    <div className="flex h-full flex-col">
      <TitleBar title={t("app.name")} />
      <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-content">
        <Logo size={36} />
        <div className="flex items-center gap-2 font-medium">
          <Spinner /> {t("starting.title")}
        </div>
        <p className="text-xs text-ink-3">{t("starting.subtitle")}</p>
      </div>
    </div>
  );
}

function BackendError({ detail, onRetry }: { detail: string; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex h-full flex-col">
      <TitleBar title={t("app.name")} />
      <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-content px-6">
        <AlertTriangle className="text-bad" size={24} aria-hidden />
        <div className="font-medium">{t("starting.error")}</div>
        {detail && <pre className="max-h-60 w-full max-w-2xl overflow-auto rounded-md border border-line bg-panel p-3 font-mono text-[11px] text-ink-2">{detail}</pre>}
        <Button variant="primary" onClick={onRetry}>
          {t("common.retry")}
        </Button>
      </div>
    </div>
  );
}
