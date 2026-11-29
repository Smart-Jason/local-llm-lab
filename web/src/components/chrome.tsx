// Window chrome drawn by the app: title bar and status bar.
import type { ReactNode } from "react";
import { bridge } from "@/lib/bridge";
import { WEB } from "@/lib/hosted";
import { Logo } from "./ui";

/** Space reserved for the OS window buttons (macOS: traffic lights on the left; Windows/Linux: overlay on the right). */
const reserve = {
  left: bridge.platform === "darwin" ? 80 : 12,
  right: bridge.platform === "win32" || bridge.platform === "linux" || (bridge.platform === "web" && !WEB) ? 144 : 12,
};

export function TitleBar({ title, center, right }: { title: ReactNode; center?: ReactNode; right?: ReactNode }) {
  return (
    <div className="drag relative flex h-[38px] shrink-0 items-center gap-2 border-b border-line bg-chrome" style={{ paddingLeft: reserve.left, paddingRight: reserve.right }}>
      <Logo size={18} />
      <div className="min-w-0 truncate text-xs font-semibold text-ink-2">{title}</div>
      {center && <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">{center}</div>}
      <div className="ml-auto flex items-center gap-1">{right}</div>
      {bridge.platform === "web" && !WEB && <FakeWindowButtons />}
    </div>
  );
}

/** Browser preview only: stands in for the native buttons so the layout looks the same. */
function FakeWindowButtons() {
  return (
    <div className="absolute top-0 right-0 flex h-full items-center text-ink-3" aria-hidden>
      {["—", "☐", "✕"].map((c) => (
        <span key={c} className="flex h-full w-12 items-center justify-center text-[11px]">
          {c}
        </span>
      ))}
    </div>
  );
}

export function StatusBar({ children }: { children: ReactNode }) {
  return <footer className="flex h-6 shrink-0 items-center gap-4 border-t border-line bg-chrome px-3 font-mono text-[10.5px] text-ink-3">{children}</footer>;
}

export function StatusItem({ children, title, onClick }: { children: ReactNode; title?: string; onClick?: () => void }) {
  const cls = "flex h-full items-center gap-1.5 whitespace-nowrap";
  return onClick ? (
    <button className={`${cls} -mx-1.5 px-1.5 hover:bg-hover hover:text-ink`} title={title} onClick={onClick}>
      {children}
    </button>
  ) : (
    <span className={cls} title={title}>
      {children}
    </span>
  );
}
