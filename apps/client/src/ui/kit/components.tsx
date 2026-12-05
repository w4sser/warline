/**
 * Reusable UI foundation components (handoff brief §3). Accessible native elements; no new UI
 * framework. Icons are the handoff kit SVGs used as CSS masks so states tint them.
 */
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";

const BASE = import.meta.env.BASE_URL;
/**
 * Absolute URL: icons are applied through a CSS custom property inside the bundled stylesheet, where a
 * relative url() would resolve against /assets/ instead of the document (base is "./").
 */
export const uiAsset = (path: string) => new URL(`${BASE}ui/${path}`, document.baseURI).href;

export function Icon({ name, className = "" }: { name: string; className?: string }) {
  return <span aria-hidden="true" className={`ui-ico ${className}`} style={{ ["--src" as string]: `url("${uiAsset(name)}.svg")` }} />;
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "quiet" | "danger"; block?: boolean; busy?: boolean; cta?: boolean };
export function Button({ variant = "quiet", block, busy, cta, className = "", children, ...rest }: BtnProps) {
  return (
    <button type="button" {...rest} aria-busy={busy || undefined} className={`ui-btn ui-btn--${variant}${block ? " ui-btn--block" : ""}${cta ? " ui-btn--cta" : ""} ${className}`}>
      {busy && <span className="ui-spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function IconButton({ icon, label, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: string; label: string }) {
  return (
    <button type="button" aria-label={label} title={label} {...rest} className={`ui-btn ui-btn--quiet ui-btn--icon ${rest.className ?? ""}`}>
      <Icon name={icon} />
    </button>
  );
}

/**
 * Bottom sheet on a native modal <dialog>: focus is trapped by the browser, Escape and the
 * backdrop close it, and focus returns to the opener on close.
 */
export function BottomSheet({ open, title, onClose, children, testId }: { open: boolean; title: string; onClose: () => void; children: ReactNode; testId?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      opener.current = document.activeElement;
      d.showModal();
    } else if (!open && d.open) {
      d.close();
    }
    if (!open) return;
    // Size and pin the sheet to what is actually visible: some iOS setups report a layout viewport
    // taller than the screen, which pushed a bottom-anchored dialog off-screen.
    const vv = window.visualViewport;
    const fit = () => {
      const h = vv?.height ?? window.innerHeight;
      const bottom = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
      d.style.setProperty("--sheet-vvh", `${Math.round(h)}px`);
      d.style.setProperty("--sheet-bottom", `${Math.round(bottom)}px`);
    };
    fit();
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    window.addEventListener("resize", fit);
    return () => {
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
    };
  }, [open]);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const onCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    const onClosed = () => {
      const o = opener.current as HTMLElement | null;
      if (o && typeof o.focus === "function") o.focus();
    };
    d.addEventListener("cancel", onCancel);
    d.addEventListener("close", onClosed);
    return () => {
      d.removeEventListener("cancel", onCancel);
      d.removeEventListener("close", onClosed);
    };
  }, [onClose]);
  return (
    <dialog
      ref={ref}
      className="ui-sheet"
      aria-label={title}
      data-testid={testId}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // backdrop tap
      }}
    >
      {open && (
        <>
          <div className="ui-sheet__handle" aria-hidden="true" />
          <div className="ui-sheet__head">
            <h2>{title}</h2>
            <IconButton icon="icons/close" label="Close" onClick={onClose} />
          </div>
          <div className="ui-sheet__body">{children}</div>
        </>
      )}
    </dialog>
  );
}

export function Notice({ kind = "info", children, testId }: { kind?: "info" | "err"; children: ReactNode; testId?: string }) {
  return (
    <div className={`ui-notice${kind === "err" ? " err" : ""}`} role={kind === "err" ? "alert" : "status"} data-testid={testId}>
      <Icon name={kind === "err" ? "icons/warning" : "icons/info"} />
      <div>{children}</div>
    </div>
  );
}

export function EmptyState({ icon, title, children, testId }: { icon: string; title: string; children?: ReactNode; testId?: string }) {
  return (
    <div className="ui-empty" data-testid={testId}>
      <Icon name={icon} />
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div className="ui-loading" role="status" aria-live="polite">
      <Icon name="brand/emblem" className="emb" />
      <span>
        <span className="ui-spinner" aria-hidden="true" /> {label}
      </span>
    </div>
  );
}

export function Toast({ text, kind = "ok" }: { text: string | null; kind?: "ok" | "err" }) {
  return (
    <div aria-live="polite" role="status">
      {text && <div className={`ui-toast${kind === "err" ? " err" : ""}`}>{text}</div>}
    </div>
  );
}

export function SupplyGlyph({ className = "" }: { className?: string }) {
  return <Icon name="icons/supply" className={`supply-glyph ${className}`} />;
}
