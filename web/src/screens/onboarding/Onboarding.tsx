import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Check } from "lucide-react";
import type { Settings } from "@shared/types";
import { TitleBar } from "@/components/chrome";
import LanguageStep from "./LanguageStep";
import LocationStep from "./LocationStep";
import SetupStep from "./SetupStep";

const STEPS = ["language", "location", "setup"] as const;
type Step = (typeof STEPS)[number];

/** Installer-style wizard: step rail on the left, page on the right, buttons in a bottom bar. */
export default function Onboarding({ initial, onDone }: { initial: Settings; onDone: () => void }) {
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>(initial.language ? (initial.installDir ? "setup" : "location") : "language");
  const index = STEPS.indexOf(step);

  return (
    <div className="flex h-full flex-col">
      <TitleBar title={t("onboarding.setupTitle")} />
      <div className="grid min-h-0 flex-1 grid-cols-[200px_minmax(0,1fr)]">
        <nav className="flex flex-col gap-0.5 bg-chrome px-3 py-5" aria-label={t("onboarding.setupTitle")}>
          {STEPS.map((s, i) => {
            const done = i < index;
            const current = i === index;
            return (
              <div key={s} className={`flex h-8 items-center gap-2.5 rounded-md px-2 ${current ? "bg-selected font-medium text-ink" : done ? "text-ink-2" : "text-ink-3"}`} aria-current={current ? "step" : undefined}>
                <span
                  className={`flex h-[18px] w-[18px] items-center justify-center rounded-full text-[10px] font-semibold ${
                    done ? "bg-ok text-white" : current ? "bg-ink text-chrome" : "border border-line-strong"
                  }`}
                >
                  {done ? <Check size={11} strokeWidth={3} aria-hidden /> : i + 1}
                </span>
                {t(`onboarding.rail.${s}`)}
              </div>
            );
          })}
        </nav>
        <main className="flex min-h-0 flex-col border-l border-line bg-content">
          {step === "language" && <LanguageStep onNext={() => setStep("location")} />}
          {step === "location" && <LocationStep initialDir={initial.installDir} onBack={() => setStep("language")} onNext={() => setStep("setup")} />}
          {step === "setup" && <SetupStep onBack={() => setStep("location")} onDone={onDone} />}
        </main>
      </div>
    </div>
  );
}

/** One wizard page: scrollable body and a fixed button bar. */
export function StepLayout({ eyebrow, title, subtitle, aside, wide = false, footer, children }: { eyebrow?: ReactNode; title: ReactNode; subtitle?: ReactNode; aside?: ReactNode; wide?: boolean; footer: ReactNode; children: ReactNode }) {
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={`${wide ? "max-w-5xl" : "max-w-3xl"} px-8 pt-7 pb-8`}>
          <div className="flex items-start gap-6">
            <div className="min-w-0 flex-1">
              {eyebrow && <div className="mb-1 text-[11px] font-semibold tracking-wide text-accent uppercase">{eyebrow}</div>}
              <h1 className={wide ? "text-[22px] font-semibold tracking-tight" : "text-lg font-semibold"}>{title}</h1>
              {subtitle && <p className="mt-1.5 max-w-2xl leading-relaxed text-ink-2">{subtitle}</p>}
            </div>
            {aside}
          </div>
          <div className="mt-6">{children}</div>
        </div>
      </div>
      <div className="flex h-12 shrink-0 items-center gap-2 border-t border-line bg-chrome/60 px-4">{footer}</div>
    </>
  );
}
