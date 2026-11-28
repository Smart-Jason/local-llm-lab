// Architecture: how the components you installed work together, with live versions and folders.
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { RefreshCw } from "lucide-react";
import { getStack, type StackInfo } from "@/lib/api";
import { SystemMap } from "@/components/SystemMap";
import { Button, Notice } from "@/components/ui";

export default function Architecture({ backendUrl }: { backendUrl: string }) {
  const { t } = useTranslation();
  const [stack, setStack] = useState<StackInfo | null>(null);
  const [error, setError] = useState(false);

  const load = () => {
    setError(false);
    getStack(backendUrl).then(setStack, () => setError(true));
  };
  useEffect(load, [backendUrl]);

  return (
    <>
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-line px-5">
        <h1 className="text-[15px] font-semibold">{t("arch.title")}</h1>
        <Button size="sm" variant="ghost" className="ml-auto" onClick={load}>
          <RefreshCw size={12} aria-hidden /> {t("arch.refresh")}
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
        <p className="mb-5 max-w-3xl leading-relaxed text-ink-2">{t("arch.intro")}</p>
        {error && (
          <div className="mb-4">
            <Notice tone="warn">{t("arch.offline")}</Notice>
          </div>
        )}
        <SystemMap stack={stack} backendUrl={backendUrl} />
      </div>
    </>
  );
}
