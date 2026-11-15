import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, CheckCircle2, Folder, XCircle } from "lucide-react";
import type { InstallPlan, PathCheck } from "@shared/types";
import { bridge } from "@/lib/bridge";
import { formatBytes } from "@/lib/format";
import { Button, Notice, Spinner } from "@/components/ui";
import { StepLayout } from "./Onboarding";

export default function LocationStep({ initialDir, onBack, onNext }: { initialDir: string | null; onBack: () => void; onNext: () => void }) {
  const { t } = useTranslation();
  const [dir, setDir] = useState<string | null>(initialDir);
  const [check, setCheck] = useState<PathCheck | null>(null);
  const [plan, setPlan] = useState<InstallPlan | null>(null);

  useEffect(() => {
    if (!dir) bridge.defaultInstallDir().then(setDir);
    bridge.installPlan().then(setPlan);
  }, [dir]);

  useEffect(() => {
    if (!dir) return;
    setCheck(null);
    let stale = false;
    bridge.checkPath(dir).then((c) => !stale && setCheck(c));
    return () => {
      stale = true;
    };
  }, [dir]);

  const change = async () => {
    const picked = await bridge.chooseDirectory(dir ?? "");
    if (picked) setDir(picked);
  };

  return (
    <StepLayout
      title={t("onboarding.location.title")}
      subtitle={t("onboarding.location.subtitle")}
      footer={
        <>
          <Button variant="ghost" onClick={onBack}>
            {t("common.back")}
          </Button>
          <Button
            variant="primary"
            className="ml-auto"
            disabled={!check?.ok}
            onClick={async () => {
              await bridge.setInstallDir(check!.path);
              onNext();
            }}
          >
            {t("common.continue")}
          </Button>
        </>
      }
    >
      <div className="flex max-w-2xl items-center gap-2">
        <div className="flex h-7 min-w-0 flex-1 items-center gap-2 rounded-md border border-line-strong bg-panel px-2">
          <Folder size={14} className="shrink-0 text-ink-3" aria-hidden />
          <code className="min-w-0 flex-1 truncate font-mono text-xs" title={dir ?? ""}>
            {dir ?? "…"}
          </code>
        </div>
        <Button onClick={change}>{t("common.change")}</Button>
      </div>
      <div className="mt-2 flex gap-5 text-xs text-ink-2">
        {plan && <span>{t("onboarding.location.needs", { size: formatBytes(plan.totalDiskBytes) })}</span>}
        {check && <span>{t("onboarding.location.free", { size: formatBytes(check.freeBytes) })}</span>}
      </div>

      <div className="mt-4 flex max-w-2xl flex-col gap-2">
        {!check && (
          <div className="flex items-center gap-2 text-xs text-ink-3">
            <Spinner /> {t("onboarding.location.checking")}
          </div>
        )}
        {check?.errors.map((k) => (
          <Notice key={k} tone="bad" icon={<XCircle size={14} />}>
            {t(k)}
          </Notice>
        ))}
        {check?.warnings.map((k) => (
          <Notice key={k} tone="warn" icon={<AlertTriangle size={14} />}>
            {t(k)}
          </Notice>
        ))}
        {check?.ok && check.warnings.length === 0 && (
          <div className="flex items-center gap-1.5 text-xs text-ok">
            <CheckCircle2 size={14} aria-hidden /> {t("onboarding.location.ok")}
          </div>
        )}
      </div>
    </StepLayout>
  );
}
