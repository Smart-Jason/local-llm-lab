// Datasets: the preset training sets, where they come from, and their rows (paged, read-only).
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { datasetRows, listDatasets, type DatasetInfo, type DatasetPage } from "@/lib/api";
import { Badge, IconButton, Notice, PropertyList, Section, Segmented, Spinner } from "@/components/ui";

const PAGE = 25;
const KEY = "lll-selected-dataset";

function remembered(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export default function Datasets({ backendUrl }: { backendUrl: string }) {
  const { t, i18n } = useTranslation();
  const [datasets, setDatasets] = useState<DatasetInfo[]>([]);
  const [selected, setSelected] = useState<string | null>(remembered);
  const [error, setError] = useState(false);

  useEffect(() => {
    listDatasets(backendUrl).then(
      (ds) => {
        setDatasets(ds);
        setSelected((s) => (s && ds.some((d) => d.id === s) ? s : (ds[0]?.id ?? null)));
      },
      () => setError(true),
    );
  }, [backendUrl]);

  const ds = datasets.find((d) => d.id === selected) ?? null;
  const name = (d: DatasetInfo) => d.name?.[i18n.language] ?? d.name?.en ?? d.id;

  return (
    <>
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-line px-5">
        <h1 className="text-[15px] font-semibold">{t("datasets.title")}</h1>
      </header>
      <div className="flex min-h-0 flex-1">
        <nav className="flex w-64 shrink-0 flex-col gap-1.5 overflow-y-auto border-r border-line p-3" aria-label={t("datasets.title")}>
          {error && <Notice tone="bad">{t("datasets.error")}</Notice>}
          {datasets.map((d) => {
            const on = d.id === selected;
            return (
              <button
                key={d.id}
                aria-current={on}
                onClick={() => {
                  setSelected(d.id);
                  try {
                    localStorage.setItem(KEY, d.id);
                  } catch {
                    /* not remembered after a restart */
                  }
                }}
                className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${on ? "border-accent bg-accent-soft" : "border-line bg-panel hover:border-line-strong"}`}
              >
                <div className="flex items-center gap-2">
                  <span className="truncate font-semibold">{name(d)}</span>
                  <Badge tone="neutral">{d.language === "en" ? "EN" : "中文"}</Badge>
                </div>
                <div className="mt-0.5 text-xs text-ink-2">{t("train.dataset.rows", { train: d.trainRows, test: d.testRows })}</div>
              </button>
            );
          })}
        </nav>
        <div className="min-w-0 flex-1 overflow-y-auto">{ds && <Detail key={ds.id} url={backendUrl} ds={ds} title={name(ds)} />}</div>
      </div>
    </>
  );
}

function Detail({ url, ds, title }: { url: string; ds: DatasetInfo; title: string }) {
  const { t } = useTranslation();
  const [split, setSplit] = useState<"train" | "test">("train");
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState<DatasetPage | null>(null);
  const [loading, setLoading] = useState(true);
  const rowsRef = useRef<HTMLDivElement>(null);
  const go = (o: number) => {
    setOffset(o);
    rowsRef.current?.scrollIntoView({ block: "start" });
  };

  useEffect(() => {
    let live = true;
    setLoading(true);
    datasetRows(url, ds.id, split, offset, PAGE)
      .then((p) => live && setPage(p))
      .catch(() => live && setPage(null))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [url, ds.id, split, offset]);

  const total = page?.total ?? (split === "train" ? ds.trainRows : ds.testRows);
  const synthetic = !!ds.quality;
  const source = ds.url ? (
    <a href={ds.url} target="_blank" rel="noreferrer" className="selectable inline-flex items-center gap-1 font-mono text-[12px] text-accent hover:underline">
      {ds.source} <ExternalLink size={11} aria-hidden />
    </a>
  ) : (
    <span className="text-ink-2">{t("datasets.syntheticSource")}</span>
  );

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4 px-5 py-5">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">{title}</h2>
          {synthetic && <Badge tone="accent">{t("datasets.synthetic")}</Badge>}
        </div>
        <p className="mt-1 text-[13px] text-ink-2">{t(`datasets.desc.${ds.id}`, { defaultValue: ds.description })}</p>
      </div>

      <Section title={t("datasets.about")}>
        <PropertyList
          rows={[
            { label: t("train.dataset.source"), value: source },
            { label: t("datasets.license"), value: <span className="font-mono text-[12px]">{ds.license}</span> },
            ...(ds.instruction ? [{ label: t("datasets.prefix"), value: <code className="selectable rounded bg-subtle px-1.5 py-0.5 font-mono text-[12px]">{ds.instruction}</code> }] : []),
            { label: t("datasets.models"), value: ds.language === "zh" ? t("datasets.qwenOnly") : t("datasets.allModels") },
            { label: t("datasets.measure"), value: ds.check === "three-bullets" ? t("datasets.measureFormat") : t("datasets.measureLoss") },
          ]}
        />
      </Section>

      {ds.quality && <div className="rounded-md border border-line bg-panel px-3 py-2 text-xs text-ink-2">{t("train.dataset.synthetic", { kept: ds.quality.kept, generated: ds.quality.generated, used: ds.quality.used })}</div>}

      <div ref={rowsRef} className="scroll-mt-4">
      <Section
        title={t("datasets.rows")}
        actions={
          <Segmented
            size="sm"
            value={split}
            onChange={(s) => {
              setSplit(s);
              setOffset(0);
            }}
            options={[
              { value: "train", label: t("datasets.train", { n: ds.trainRows }) },
              { value: "test", label: t("datasets.test", { n: ds.testRows }) },
            ]}
          />
        }
      >
        <p className="border-b border-line px-3 py-2 text-xs text-ink-3">{split === "train" ? t("datasets.trainHint") : t("datasets.testHint")}</p>
        <div className="relative">
          <table className="w-full table-fixed text-[13px]">
            <thead>
              <tr className="border-b border-line text-left text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">
                <th className="w-12 px-3 py-1.5 text-right">#</th>
                <th className="w-[45%] px-3 py-1.5">{t("train.dataset.prompt")}</th>
                <th className="px-3 py-1.5">{t("train.dataset.answer")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {page?.rows.map((r, i) => (
                <tr key={offset + i} className="align-top">
                  <td className="px-3 py-2 text-right font-mono text-[11px] text-ink-3">{offset + i + 1}</td>
                  <td className="selectable px-3 py-2 break-words text-ink-2">
                    {ds.instruction && r.prompt.startsWith(ds.instruction) ? (
                      <>
                        <span className="text-ink-3">{ds.instruction}</span>
                        {r.prompt.slice(ds.instruction.length)}
                      </>
                    ) : (
                      r.prompt
                    )}
                  </td>
                  <td className="selectable px-3 py-2 break-words whitespace-pre-line">{r.response}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && (
            <div className="absolute inset-0 flex items-start justify-center bg-panel/60 pt-10">
              <Spinner />
            </div>
          )}
          {!loading && !page?.rows.length && <p className="px-3 py-6 text-center text-xs text-ink-3">{t("datasets.empty")}</p>}
        </div>
        <footer className="flex h-10 items-center gap-2 border-t border-line px-3 text-xs text-ink-2">
          <span className="font-mono">{total ? t("datasets.range", { from: offset + 1, to: Math.min(offset + PAGE, total), total }) : "—"}</span>
          <span className="ml-auto" />
          <IconButton label={t("datasets.prev")} tipPos="bottom" disabled={offset === 0} onClick={() => go(Math.max(0, offset - PAGE))}>
            <ChevronLeft size={15} />
          </IconButton>
          <IconButton label={t("datasets.next")} tipPos="bottom" disabled={offset + PAGE >= total} onClick={() => go(offset + PAGE)}>
            <ChevronRight size={15} />
          </IconButton>
        </footer>
      </Section>
      </div>
    </div>
  );
}
