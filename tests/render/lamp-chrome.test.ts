import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_LAMP_CLEARANCE_LEFT_PX,
  DESKTOP_HEADER_LEFT_PX,
  explorerMarkRect,
  lampClearanceLeftPx,
  restartCenterBlockedByRect,
  syncLampChromeLayout,
} from "../../ui/lamp-chrome.ts";
import type { RendererScene } from "../../render/scene.ts";

const desktopMatchMedia = (query: string): MediaQueryList =>
  ({
    matches: query.includes("max-width: 820px") ? false : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
    onchange: null,
  }) as MediaQueryList;

const narrowMatchMedia = (query: string): MediaQueryList =>
  ({
    ...desktopMatchMedia(query),
    matches: query.includes("max-width: 820px"),
  }) as MediaQueryList;

const mockExplorer = (): HTMLElement => {
  const props = new Map<string, string>();
  return {
    style: {
      setProperty: (name: string, value: string) => props.set(name, value),
      removeProperty: (name: string) => {
        props.delete(name);
        return "";
      },
      getPropertyValue: (name: string) => props.get(name) ?? "",
    },
  } as unknown as HTMLElement;
};

const courtsideScene = {
  projectClient: () => [
    { x: 280, y: 100, inFront: true },
    { x: 310, y: 120, inFront: true },
  ],
} as unknown as RendererScene;

const stubWindow = (matchMedia: (query: string) => MediaQueryList): void => {
  vi.stubGlobal("window", { matchMedia });
};

// Ref courtside→top down→821×720 repro: toolbar Matchup target rect pinned from that layout.
const TOPDOWN_821_MATCHUP_TARGET = {
  left: 555,
  top: 20,
  right: 625,
  bottom: 54,
  width: 70,
  height: 34,
} as const;

const TOPDOWN_821_RESTART_MARK = {
  width: 132,
  height: 48,
  top: 22,
} as const;

// Courtside projection at 1920×720 that leaked into top-down before the fix.
const STALE_COURTSIDE_CLEARANCE_PX = 489;

describe("syncLampChromeLayout", () => {
  it("clears stale courtside offset when top down is active", () => {
    stubWindow(desktopMatchMedia);
    const explorer = mockExplorer();
    explorer.style.setProperty("--lamp-clearance-left", `${STALE_COURTSIDE_CLEARANCE_PX}px`);
    syncLampChromeLayout(courtsideScene, explorer, "topdown");
    expect(explorer.style.getPropertyValue("--lamp-clearance-left")).toBe("");
    vi.unstubAllGlobals();
  });

  it("clears offset on narrow viewports regardless of camera", () => {
    stubWindow(narrowMatchMedia);
    const explorer = mockExplorer();
    explorer.style.setProperty("--lamp-clearance-left", `${STALE_COURTSIDE_CLEARANCE_PX}px`);
    syncLampChromeLayout(courtsideScene, explorer, "courtside");
    expect(explorer.style.getPropertyValue("--lamp-clearance-left")).toBe("");
    vi.unstubAllGlobals();
  });

  it("derives clearance from courtside lamp projection at desktop widths", () => {
    stubWindow(desktopMatchMedia);
    const explorer = mockExplorer();
    syncLampChromeLayout(courtsideScene, explorer, "courtside");
    expect(Number.parseInt(explorer.style.getPropertyValue("--lamp-clearance-left"), 10)).toBe(
      lampClearanceLeftPx(310),
    );
    vi.unstubAllGlobals();
  });
});

describe("lamp clearance overlap at 821x720", () => {
  it("blocks restart center on Matchup when stale courtside offset survives top down", () => {
    const restart = explorerMarkRect(
      DESKTOP_HEADER_LEFT_PX,
      STALE_COURTSIDE_CLEARANCE_PX,
      TOPDOWN_821_RESTART_MARK.width,
      TOPDOWN_821_RESTART_MARK.height,
      TOPDOWN_821_RESTART_MARK.top,
    );
    expect(
      restartCenterBlockedByRect(restart, TOPDOWN_821_MATCHUP_TARGET),
      "stale offset should block restart on Matchup",
    ).toBe(true);
  });

  it("keeps restart center clear after top down clears offset to CSS default", () => {
    const restart = explorerMarkRect(
      DESKTOP_HEADER_LEFT_PX,
      DEFAULT_LAMP_CLEARANCE_LEFT_PX,
      TOPDOWN_821_RESTART_MARK.width,
      TOPDOWN_821_RESTART_MARK.height,
      TOPDOWN_821_RESTART_MARK.top,
    );
    expect(
      restartCenterBlockedByRect(restart, TOPDOWN_821_MATCHUP_TARGET),
      "cleared offset must not block restart on Matchup",
    ).toBe(false);
  });
});

describe("lampClearanceLeftPx", () => {
  it("maps projected lamp x to header margin", () => {
    expect(lampClearanceLeftPx(310)).toBe(280);
    expect(lampClearanceLeftPx(519)).toBe(STALE_COURTSIDE_CLEARANCE_PX);
  });
});
