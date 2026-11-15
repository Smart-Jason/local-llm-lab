import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Language } from "@shared/types";
import { bridge } from "@/lib/bridge";
import { Button } from "@/components/ui";
import { StepLayout } from "./Onboarding";

const OPTIONS: { id: Language; label: string; hint: string }[] = [
  { id: "en", label: "English", hint: "Use English" },
  { id: "zh-CN", label: "简体中文", hint: "使用简体中文" },
  { id: "zh-TW", label: "繁體中文（台灣）", hint: "使用繁體中文" },
];

export default function LanguageStep({ onNext }: { onNext: () => void }) {
  const { t, i18n } = useTranslation();
  const [selected, setSelected] = useState<Language>((i18n.language as Language) ?? "en");

  const pick = (lang: Language) => {
    setSelected(lang);
    i18n.changeLanguage(lang);
  };

  const next = async () => {
    await bridge.setLanguage(selected);
    onNext();
  };

  return (
    <StepLayout
      title={t("onboarding.language.title")}
      subtitle={t("onboarding.language.subtitle")}
      footer={
        <Button variant="primary" className="ml-auto" onClick={next}>
          {t("common.continue")}
        </Button>
      }
    >
      <div className="max-w-sm overflow-hidden rounded-lg border border-line bg-panel" role="radiogroup">
        {OPTIONS.map((o, i) => {
          const on = o.id === selected;
          return (
            <button
              key={o.id}
              role="radio"
              aria-checked={on}
              onClick={() => pick(o.id)}
              onDoubleClick={next}
              className={`flex w-full items-center gap-3 px-3 py-2.5 text-left ${i > 0 ? "border-t border-line" : ""} ${on ? "bg-accent-soft" : "hover:bg-hover"}`}
            >
              <span className={`flex h-4 w-4 items-center justify-center rounded-full border ${on ? "border-accent bg-accent" : "border-line-strong bg-panel"}`} aria-hidden>
                {on && <span className="h-1.5 w-1.5 rounded-full bg-accent-ink" />}
              </span>
              <span className={`flex-1 font-medium ${on ? "text-accent-soft-ink" : ""}`}>{o.label}</span>
              <span className={`text-xs ${on ? "text-accent-soft-ink" : "text-ink-3"}`}>{o.hint}</span>
            </button>
          );
        })}
      </div>
    </StepLayout>
  );
}
