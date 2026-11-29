// The main window after setup: title bar, icon rail, the current page, and a status bar with live telemetry.
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { BookOpen, Bot, Boxes, Check, Database, Network, FlaskConical, FolderOpen, Languages, MessageSquareText, Moon, Settings as SettingsIcon, Sun } from "lucide-react";
import type { Language, Settings } from "@shared/types";
import { MODELS, type ModelId } from "@shared/presets";
import { listModels, useTelemetry } from "@/lib/api";
import { bridge } from "@/lib/bridge";
import { DEMO, DESKTOP_DOWNLOAD, WEB } from "@/lib/hosted";
import { formatGB } from "@/lib/format";
import { setTheme, useTheme } from "@/lib/theme";
import { StatusBar, StatusItem, TitleBar } from "@/components/chrome";
import { IconButton } from "@/components/ui";
import Home from "./Home";
import RunView from "./run/RunView";
import TrainView from "./train/TrainView";
import Assistant from "./Assistant";
import Datasets from "./Datasets";
import Guide from "./Guide";
import Architecture from "./Architecture";
import Journal, { ProgressRing } from "./Journal";
import { CONCEPTS, useLearning } from "@/lib/learning";
import SettingsPage, { LANGUAGES } from "./Settings";

export type View = { name: "home" } | { name: "run"; modelId: ModelId } | { name: "train"; modelId: ModelId } | { name: "assistant" } | { name: "datasets" } | { name: "architecture" } | { name: "guide" } | { name: "learning" } | { name: "settings" };

export default function Lab({ backendUrl, settings }: { backendUrl: string; settings: Settings }) {
  const { t } = useTranslation();
  const [view, setView] = useState<View>({ name: "home" });
  const [lastModel, setLastModel] = useState<ModelId | null>(null);
  // The model selected on the Models page; kept across pages and restarts so it isn't reset to the recommended one.
  const [picked, setPicked] = useState<ModelId | null>(() => {
    try {
      const id = localStorage.getItem("lll-selected-model");
      return MODELS.some((m) => m.id === id) ? (id as ModelId) : null;
    } catch {
      return null;
    }
  });
  const pick = useCallback((id: ModelId) => {
    setPicked(id);
    try {
      localStorage.setItem("lll-selected-model", id);
    } catch {
      /* not remembered after a restart */
    }
  }, []);
  const [loaded, setLoaded] = useState<ModelId | null>(null);
  const telemetry = useTelemetry(backendUrl);
  const theme = useTheme();
  const { learned } = useLearning();
  const learnedCount = CONCEPTS.filter((c) => learned[c.id]).length;

  const refreshLoaded = useCallback(() => {
    listModels(backendUrl).then((all) => setLoaded(all.find((m) => m.loaded)?.id ?? null), () => {});
  }, [backendUrl]);
  useEffect(refreshLoaded, [refreshLoaded, view]);

  const openRun = (modelId: ModelId) => {
    pick(modelId);
    setLastModel(modelId);
    setView({ name: "run", modelId });
  };
  const openTrain = (modelId: ModelId) => {
    pick(modelId);
    setLastModel(modelId);
    setView({ name: "train", modelId });
  };
  const loadedModel = MODELS.find((m) => m.id === loaded);

  return (
    <div className="flex h-full flex-col">
      <TitleBar
        title={t("app.name")}
        right={
          WEB ? (
            <div className="no-drag flex items-center gap-2">
              {DEMO && (
                <button onClick={restartDemo} className="h-6 rounded-md px-2 text-xs text-ink-3 hover:bg-hover hover:text-ink">
                  {t("demo.restart")}
                </button>
              )}
              <a href={DESKTOP_DOWNLOAD} target="_blank" rel="noreferrer" title={t(DEMO ? "demo.note" : "hosted.note")} className="flex h-6 items-center gap-1.5 rounded-md border border-accent/50 bg-accent-soft px-2.5 text-xs text-accent-soft-ink hover:border-accent">
                <span className="font-semibold">{t(DEMO ? "demo.badge" : "hosted.badge")}</span>
                <span className="text-ink-3">·</span>
                {t("hosted.getApp")}
              </a>
            </div>
          ) : undefined
        }
        center={
          loadedModel ? (
            <button onClick={() => openRun(loadedModel.id)} className="no-drag flex h-6 items-center gap-2 rounded-md border border-line bg-content px-2.5 text-xs hover:border-line-strong">
              <span className="h-1.5 w-1.5 rounded-full bg-ok shadow-[0_0_6px_var(--ok)]" aria-hidden />
              <span className="font-medium">{loadedModel.displayName}</span>
              <span className="text-ink-3">{t("nav.loaded")}</span>
            </button>
          ) : (
            <span className="text-xs text-ink-3">{t("nav.noModel")}</span>
          )
        }
      />
      <div className="flex min-h-0 flex-1">
        <nav className="flex w-[52px] shrink-0 flex-col items-center gap-1 border-r border-line bg-chrome py-2" aria-label="Main">
          <IconButton label={t("nav.models")} active={view.name === "home"} onClick={() => setView({ name: "home" })}>
            <Boxes size={17} />
          </IconButton>
          <IconButton label={t("nav.run")} active={view.name === "run"} disabled={!lastModel && !loaded} onClick={() => openRun((lastModel ?? loaded)!)}>
            <MessageSquareText size={17} />
          </IconButton>
          <IconButton label={t("nav.train")} active={view.name === "train"} disabled={!lastModel && !loaded} onClick={() => openTrain((lastModel ?? loaded)!)}>
            <FlaskConical size={17} />
          </IconButton>
          <IconButton label={t("nav.assistant")} active={view.name === "assistant"} onClick={() => setView({ name: "assistant" })}>
            <Bot size={17} />
          </IconButton>
          <IconButton label={t("nav.datasets")} active={view.name === "datasets"} onClick={() => setView({ name: "datasets" })}>
            <Database size={17} />
          </IconButton>
          <IconButton label={t("nav.architecture")} active={view.name === "architecture"} onClick={() => setView({ name: "architecture" })}>
            <Network size={17} />
          </IconButton>
          <IconButton label={t("nav.guide")} active={view.name === "guide"} onClick={() => setView({ name: "guide" })}>
            <BookOpen size={17} />
          </IconButton>
          <div className="flex-1" />
          <button
            aria-label={t("learning.progress")}
            data-tip={`${t("learning.progress")} · ${learnedCount}/${CONCEPTS.length}`}
            onClick={() => setView({ name: "learning" })}
            className={`mb-1 flex h-9 w-9 items-center justify-center rounded-md ${view.name === "learning" ? "bg-selected" : "hover:bg-hover"}`}
          >
            <ProgressRing n={learnedCount} total={CONCEPTS.length} />
          </button>
          <IconButton label={theme.resolved === "dark" ? t("settings.light") : t("settings.dark")} onClick={() => setTheme(theme.resolved === "dark" ? "light" : "dark")}>
            {theme.resolved === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </IconButton>
          <LanguageMenu />
          <IconButton label={t("nav.settings")} active={view.name === "settings"} onClick={() => setView({ name: "settings" })}>
            <SettingsIcon size={17} />
          </IconButton>
        </nav>
        <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-content">
          {view.name === "home" && <Home backendUrl={backendUrl} loaded={loaded} selected={picked ?? loaded} onSelect={pick} onRun={openRun} onTrain={openTrain} />}
          {view.name === "run" && (
            <RunView key={view.modelId} backendUrl={backendUrl} modelId={view.modelId} telemetry={telemetry} onExit={() => setView({ name: "home" })} onLoaded={refreshLoaded} onOpenSettings={() => setView({ name: "settings" })} />
          )}
          {view.name === "train" && (
            <TrainView key={view.modelId} backendUrl={backendUrl} modelId={view.modelId} telemetry={telemetry} onExit={() => setView({ name: "home" })} onLoaded={refreshLoaded} onOpenSettings={() => setView({ name: "settings" })} />
          )}
          {view.name === "learning" && <Journal />}
          {view.name === "datasets" && <Datasets backendUrl={backendUrl} />}
          {view.name === "architecture" && <Architecture backendUrl={backendUrl} />}
          {view.name === "guide" && <Guide />}
          {view.name === "assistant" && <Assistant backendUrl={backendUrl} onOpenSettings={() => setView({ name: "settings" })} />}
          {view.name === "settings" && <SettingsPage installDir={settings.installDir} hasApiKey={!!settings.hasApiKey} backendUrl={backendUrl} />}
        </main>
      </div>
      <StatusBar>
        <StatusItem>
          <span className={`h-1.5 w-1.5 rounded-full ${telemetry ? "bg-ok" : "bg-ink-3"}`} aria-hidden />
          {telemetry ? t("nav.engine") : t("nav.engineOff")}
        </StatusItem>
        {telemetry && (
          <>
            <StatusItem title="CPU">
              <span className="text-m-cpu">CPU</span> {String(Math.round(telemetry.cpu_percent)).padStart(2, " ")}%
            </StatusItem>
            <StatusItem title={t("hardware.ram")}>
              <span className="text-m-ram">RAM</span> {formatGB(telemetry.ram_used_gb)}/{formatGB(telemetry.ram_total_gb)} GB
            </StatusItem>
            {telemetry.gpu && (
              <>
                <StatusItem title={telemetry.gpu.name}>
                  <span className="text-m-gpu">GPU</span> {Math.round(telemetry.gpu.util_percent)}%
                </StatusItem>
                <StatusItem title={telemetry.gpu.name}>
                  <span className="text-m-vram">VRAM</span> {formatGB(telemetry.gpu.vram_used_gb)}/{formatGB(telemetry.gpu.vram_total_gb)} GB
                </StatusItem>
              </>
            )}
          </>
        )}
        <span className="ml-auto" />
        {settings.installDir && !WEB && (
          <StatusItem title={settings.installDir} onClick={() => bridge.openPath(settings.installDir!)}>
            <FolderOpen size={11} aria-hidden /> {t("home.disk")}
          </StatusItem>
        )}
        <StatusItem>v{__APP_VERSION__}</StatusItem>
      </StatusBar>
    </div>
  );
}

function LanguageMenu() {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open]);
  const pick = (l: Language) => {
    i18n.changeLanguage(l);
    bridge.setLanguage(l);
    setOpen(false);
  };
  return (
    <div ref={ref} className="relative">
      <IconButton label={t("settings.language")} active={open} onClick={() => setOpen((o) => !o)}>
        <Languages size={16} />
      </IconButton>
      {open && (
        <ul className="absolute bottom-0 left-[calc(100%+8px)] z-40 w-44 rounded-lg bg-panel p-1" style={{ boxShadow: "var(--shadow)" }}>
          {LANGUAGES.map((l) => (
            <li key={l.id}>
              <button onClick={() => pick(l.id)} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-hover">
                <span className="w-3.5">{i18n.language === l.id && <Check size={13} className="text-accent" aria-hidden />}</span>
                <span className="flex-1">{l.label}</span>
                <span className="text-[11px] text-ink-3">{l.code}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Interactive demo: forget everything simulated so far and start again. */
function restartDemo() {
  try {
    localStorage.clear();
  } catch {
    /* nothing stored */
  }
  location.reload();
}
