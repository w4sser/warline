import { useRef, type ReactNode } from "react";
import { Icon, IconButton } from "../kit/components.tsx";

export type Tab = "shop" | "decks" | "battle" | "collection" | "operations";
export const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "shop", label: "Shop", icon: "nav/shop" },
  { id: "decks", label: "Decks", icon: "nav/decks" },
  { id: "battle", label: "Battle", icon: "nav/battle" },
  { id: "collection", label: "Collection", icon: "nav/collection" },
  { id: "operations", label: "Operations", icon: "nav/operations" },
];

/** Persistent menu shell: top bar, scrollable content, five-tab bottom navigation. */
export function AppShell({ tab, onTab, name, onSettings, badges, children }: { tab: Tab; onTab: (t: Tab) => void; name: string; onSettings: () => void; badges?: Partial<Record<Tab, number>>; children: ReactNode }) {
  const scroll = useRef<Record<string, number>>({});
  const content = useRef<HTMLDivElement>(null);
  const go = (t: Tab) => {
    if (content.current) scroll.current[tab] = content.current.scrollTop;
    onTab(t);
    requestAnimationFrame(() => {
      if (content.current) content.current.scrollTop = scroll.current[t] ?? 0; // keep each tab's scroll position
    });
  };
  const display = name.trim() || "Commander";
  return (
    <div className="ui-root" data-testid="menu">
      <header className="ui-topbar">
        <button type="button" className="ui-commander" onClick={onSettings} aria-label={`Commander ${display}, open settings`}>
          <span className="ui-avatar" aria-hidden="true">{display[0]!.toUpperCase()}</span>
          <span>
            <span className="lbl">{name.trim() ? "Commander" : "Tap to set name"}</span>
            <span className="nm">{display}</span>
          </span>
        </button>
        <IconButton icon="icons/settings" label="Settings" onClick={onSettings} data-testid="settings" />
      </header>
      <main className="ui-content" ref={content} id="ui-main">
        {children}
      </main>
      <nav className="ui-nav" aria-label="Main">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={t.id === "battle" ? "center" : ""} aria-current={tab === t.id ? "page" : undefined} onClick={() => go(t.id)} data-testid={`tab-${t.id}`}>
            <Icon name={t.icon} />
            {t.label}
            {!!badges?.[t.id] && <span className="dot" aria-label={`${badges[t.id]} new`}>{badges[t.id]}</span>}
          </button>
        ))}
      </nav>
    </div>
  );
}

/** Honest unavailable state for destinations whose systems do not exist yet. */
export function Unavailable({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <div className="ui-page">
      <div className="ui-empty" data-testid="unavailable">
        <Icon name={icon} />
        <h2>{title}</h2>
        <p>Not available in this build.</p>
        <p>{text}</p>
      </div>
    </div>
  );
}
