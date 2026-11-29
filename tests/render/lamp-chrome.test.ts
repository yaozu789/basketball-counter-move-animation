import { describe, expect, it, vi } from "vitest";
import { syncLampChromeLayout } from "../../ui/lamp-chrome.ts";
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

describe("syncLampChromeLayout", () => {
  it("clears stale courtside offset when top down is active", () => {
    stubWindow(desktopMatchMedia);
    const explorer = mockExplorer();
    explorer.style.setProperty("--lamp-clearance-left", "489px");
    syncLampChromeLayout(courtsideScene, explorer, "topdown");
    expect(explorer.style.getPropertyValue("--lamp-clearance-left")).toBe("");
    vi.unstubAllGlobals();
  });

  it("clears offset on narrow viewports regardless of camera", () => {
    stubWindow(narrowMatchMedia);
    const explorer = mockExplorer();
    explorer.style.setProperty("--lamp-clearance-left", "489px");
    syncLampChromeLayout(courtsideScene, explorer, "courtside");
    expect(explorer.style.getPropertyValue("--lamp-clearance-left")).toBe("");
    vi.unstubAllGlobals();
  });

  it("derives clearance from courtside lamp projection at desktop widths", () => {
    stubWindow(desktopMatchMedia);
    const explorer = mockExplorer();
    syncLampChromeLayout(courtsideScene, explorer, "courtside");
    expect(Number.parseInt(explorer.style.getPropertyValue("--lamp-clearance-left"), 10)).toBe(280);
    vi.unstubAllGlobals();
  });
});
