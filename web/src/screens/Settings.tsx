import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Check, FolderOpen, KeyRound, Monitor, Moon, Sun } from "lucide-react";
import type { Language, ThemePref } from "@shared/types";
import { bridge } from "@/lib/bridge";
import { useAgentStatus } from "@/lib/agent";
import { setTheme, useTheme } from "@/lib/theme";
import { Button, Section, Segmented } from "@/components/ui";
import { WEB } from "@/lib/hosted";

export const LANGUAGES: { id: Language; label: string; code: string }[] = [
  { id: "en", label: "English", code: "EN" },
  { id: "zh-CN", label: "简体中文", code: "简" },
  { id: "zh-TW", label: "繁體中文（台灣）", code: "繁" },
];

export default function SettingsPage({ installDir, hasApiKey, backendUrl }: { installDir: string | null; hasApiKey: boolean; backendUrl: string }) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();

  const pickLanguage = (l: Language) => {
    i18n.changeLanguage(l);
    bridge.setLanguage(l);
  };

  return (
    <>
      <header className="flex h-12 shrink-0 items-center border-b border-line px-5">
        <h1 className="text-[15px] font-semibold">{t("nav.settings")}</h1>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex max-w-2xl flex-col gap-4 px-5 py-5">
          <Section title={t("settings.appearance")}>
            <Row label={t("settings.theme")} hint={t("settings.themeHint")}>
              <Segmented<ThemePref>
                value={theme.pref}
                onChange={setTheme}
                options={[
                  { value: "system", label: t("settings.system"), icon: <Monitor size={12} aria-hidden /> },
                  { value: "light", label: t("settings.light"), icon: <Sun size={12} aria-hidden /> },
                  { value: "dark", label: t("settings.dark"), icon: <Moon size={12} aria-hidden /> },
                ]}
              />
            </Row>
          </Section>

          <Section title={t("settings.language")}>
            <div role="radiogroup" className="divide-y divide-line">
              {LANGUAGES.map((l) => {
                const on = i18n.language === l.id;
                return (
                  <button key={l.id} role="radio" aria-checked={on} onClick={() => pickLanguage(l.id)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-hover">
                    <span className="flex h-6 w-6 items-center justify-center rounded bg-subtle text-[11px] font-semibold text-ink-2">{l.code}</span>
                    <span className="flex-1">{l.label}</span>
                    {on && <Check size={14} className="text-accent" aria-hidden />}
                  </button>
                );
              })}
            </div>
            <p className="border-t border-line px-3 py-2 text-xs text-ink-3">{t("settings.languageHint")}</p>
          </Section>

          {/* The online demo uses its own key and folder; neither is yours to change. */}
          {!WEB && <ApiKeySection initial={hasApiKey} backendUrl={backendUrl} />}

          {!WEB && (
          <Section title={t("settings.storage")}>
            <Row label={t("home.disk")} hint={t("settings.storageHint")}>
              <Button size="sm" onClick={() => installDir && bridge.openPath(installDir)} disabled={!installDir}>
                <FolderOpen size={12} aria-hidden /> {t("common.openFolder")}
              </Button>
            </Row>
            {installDir && <div className="selectable border-t border-line px-3 py-2 font-mono text-[11px] text-ink-2">{installDir}</div>}
          </Section>
          )}

          <Section title={t("settings.about")}>
            <Row label={t("app.name")} hint={t("app.tagline")}>
              <span className="font-mono text-xs text-ink-3">v{__APP_VERSION__}</span>
            </Row>
          </Section>
        </div>
      </div>
    </>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="font-medium">{label}</div>
        {hint && <div className="text-xs text-ink-3">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

function ApiKeySection({ initial, backendUrl }: { initial: boolean; backendUrl: string }) {
  const { t } = useTranslation();
  const [saved, setHas] = useState(initial);
  const backend = useAgentStatus(backendUrl);
  // A key can also come from the developer's .env file; the backend knows either way.
  const has = saved || backend.hasKey === true;
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (value: string) => {
    setBusy(true);
    setHas(await bridge.setApiKey(value));
    backend.refresh();
    setDraft("");
    setBusy(false);
  };
  return (
    <Section title={t("settings.agents")}>
      <Row label={t("settings.apiKey")} hint={t("settings.apiKeyHint")}>
        <span className={`flex items-center gap-1.5 text-xs ${has ? "text-ok" : "text-ink-3"}`}>
          <KeyRound size={12} aria-hidden /> {has ? t("settings.keySet") : t("settings.keyMissing")}
        </span>
      </Row>
      <div className="flex gap-2 border-t border-line px-3 py-2.5">
        <input
          type="password"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="sk-…"
          autoComplete="off"
          spellCheck={false}
          className="h-7 min-w-0 flex-1 rounded-md border border-line-strong bg-panel px-2.5 font-mono text-xs outline-none focus:border-accent"
        />
        <Button variant="primary" disabled={!draft.trim() || busy} onClick={() => save(draft)}>
          {t("settings.save")}
        </Button>
        {saved && (
          <Button disabled={busy} onClick={() => save("")}>
            {t("settings.remove")}
          </Button>
        )}
      </div>
    </Section>
  );
}
