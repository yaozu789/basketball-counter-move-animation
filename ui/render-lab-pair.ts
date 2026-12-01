import { profilePairPreview } from "./paired-jab-f/profile-preview.ts";
import { illustrativeProfileForSizeLevel } from "../engine/vnext/character/profile.js";
import { admitPairedJab } from "./paired-jab-f/admission.ts";
import { fixtures } from "./paired-jab-f/registry.ts";
import { createSyntheticPair, type PairPlaybackProvider } from "../render/provider-pair.ts";
import type { ProviderFrame } from "../render/provider-types.ts";
import type { RendererScene } from "../render/scene.ts";

export function installPairPreview(
  app: HTMLElement,
  scene: RendererScene,
  restoreClip: () => void,
): {
  readonly activate: () => void;
  readonly deactivate: () => void;
  readonly active: () => boolean;
  readonly selectionId: () => string | null;
  readonly refresh: (frame: ProviderFrame) => void;
} {
  const query = <T extends HTMLElement>(selector: string): T => {
    const element = app.querySelector<T>(selector);
    if (!element) throw new Error(`Missing pair preview element: ${selector}`);
    return element;
  };
  const clipButton = query<HTMLButtonElement>("[data-mode='clip']");
  const pairButton = query<HTMLButtonElement>("[data-mode='pair']");
  const scrub = query<HTMLInputElement>("[data-pair-scrub]");
  const markerSelect = query<HTMLSelectElement>("[data-pair-marker]");
  const controls = query<HTMLElement>("[data-pair-controls]");
  const title = query<HTMLElement>("[data-playback-title]");
  const modeLabel = query<HTMLElement>("[data-playback-mode-label]");
  const provenance = query<HTMLElement>("[data-playback-provenance]");
  const placement = query<HTMLElement>("[data-display-placement]");
  const status = query<HTMLElement>("[data-pair-status]");
  let provider: PairPlaybackProvider | null = null;
  const selection = document.createElement("select");
  selection.setAttribute("aria-label", "Synthetic pair fixture");
  selection.dataset.pairFixture = "";
  selection.add(new Option("Original plumbing preview", "mock"));
  for (const id of Object.keys(fixtures)) selection.add(new Option(id, id));
  const diagnostic = document.createElement("input");
  diagnostic.type = "checkbox";
  diagnostic.dataset.pairDiagnostic = "";
  const diagnosticLabel = document.createElement("label");
  diagnosticLabel.append(diagnostic, " Explicit rule diagnostic");
  const admissionLabel = document.createElement("p");
  admissionLabel.dataset.pairAdmission = "";
  const size = document.createElement("select");
  size.dataset.pairProfile = "";
  size.setAttribute("aria-label", "Fictional profile comparison");
  size.add(new Option("Original fixture geometry", "original"));
  size.add(new Option("Profile diagnostic: balanced / balanced", "3"));
  size.add(new Option("Profile diagnostic: larger holder / balanced", "5"));
  controls.append(selection, diagnosticLabel, size, admissionLabel);

  const deactivate = (): void => {
    provider = null;
    controls.hidden = true;
    pairButton.classList.remove("is-active");
    clipButton.classList.add("is-active");
    pairButton.setAttribute("aria-pressed", "false");
    clipButton.setAttribute("aria-pressed", "true");
    title.textContent = "Clip playback";
    modeLabel.textContent = "Clip";
    provenance.textContent = "Ingestion fixture / read-only provider";
    placement.textContent = "display placement: start pelvis -> top spot";
    status.textContent = "";
    markerSelect.replaceChildren();
  };
  const activate = (): void => {
    const choice = selection.value;
    const admission =
      choice === "mock" ? null : admitPairedJab(fixtures[choice], diagnostic.checked);
    const profile =
      admission?.status === "eligible" && size.value !== "original"
        ? profilePairPreview(
            fixtures[choice],
            illustrativeProfileForSizeLevel(size.value === "5" ? 5 : 3),
            illustrativeProfileForSizeLevel(3),
          )
        : null;
    const next = profile
      ? profile.provider
      : admission === null
        ? createSyntheticPair()
        : admission.provider;
    admissionLabel.textContent =
      admission === null
        ? "Original synthetic plumbing demo"
        : `${admission.status}: ${admission.reason}${"projection" in admission ? ` | ${admission.projection.original.length} original / ${admission.projection.projected.length} projected | release ${admission.cutoff} s; tail display-only` : ""}`;
    if (profile)
      admissionLabel.textContent += ` | ${profile.status}: ${profile.reason}${"metrics" in profile ? ` | proxies ${JSON.stringify(profile.metrics)}` : ""}`;
    if (!next) {
      admissionLabel.textContent +=
        " | Selection blocked; showing original plumbing preview instead";
    }
    provider = next ?? createSyntheticPair();
    controls.hidden = false;
    clipButton.classList.remove("is-active");
    pairButton.classList.add("is-active");
    pairButton.setAttribute("aria-pressed", "true");
    clipButton.setAttribute("aria-pressed", "false");
    title.textContent = "Two-player preview";
    modeLabel.textContent = "Pair";
    provenance.textContent = "Synthetic diagnostic / not world replay";
    placement.textContent = "court-local SI / no clip placement";
    query("[data-clip-id]").textContent = provider.id;
    query("[data-clip-label]").textContent = "A / holder · B / guard";
    query("[data-clip-kind]").textContent = "synthetic pair";
    query("[data-fixture-status]").textContent = "diagnostic";
    query("[data-ingestion-status]").textContent = "fictional coordinates / not measured";
    scrub.max = String(provider.durationSeconds * 1000);
    scrub.value = "0";
    markerSelect.replaceChildren(new Option("Seek to annotated marker", ""));
    for (const marker of provider.markers) {
      const label = `${marker.t.toFixed(3)} s · ${marker.actorId} · ${marker.status ?? "annotation"} · ${marker.kind}${marker.foot ? ` · ${marker.foot}` : ""}`;
      const option = new Option(label, marker.id);
      option.title = marker.provenance;
      markerSelect.add(option);
    }
    scene.setProvider(provider, false);
  };
  const refresh = (frame: ProviderFrame): void => {
    const display = scene.getProviderDisplayDiagnostics();
    controls.dataset.actorIds = display.actorIds.join(",");
    controls.dataset.pelvisWorld = JSON.stringify(display.pelvisWorld);
    if (provider === null) return;
    controls.dataset.ballWorld = JSON.stringify(display.ballWorld);
    controls.dataset.timeSeconds = String(frame.t);
    controls.dataset.sampleIndex = String(frame.sampleIndex);
    controls.dataset.interpolated = String(frame.interpolated);
    scrub.value = String(frame.t * 1000);
    const owner = frame.ball.owner;
    const ownerLabel =
      owner.kind === "actor"
        ? `${owner.actorId} (${owner.source})`
        : owner.kind === "none"
          ? `none (${owner.source})`
          : "unknown";
    const actorLines = provider.actors.map(({ id }) => {
      const actor = frame.players[id]!;
      const foot = (side: "left" | "right") =>
        `${actor.feet[side].state} (${actor.feet[side].source})`;
      const heading = actor.heading === null ? "unknown" : `${actor.heading.toFixed(2)} rad`;
      return `${id}: L ${foot("left")} / R ${foot("right")} / heading ${heading}`;
    });
    const reached = provider.markers.filter((marker) => marker.t <= frame.t);
    const last = reached.at(-1);
    const next = provider.markers[reached.length];
    const groupLabel = (at: number | undefined): string => {
      if (at === undefined || provider === null) return "—";
      const labels = provider.markers
        .filter((marker) => marker.t === at)
        .map(
          (marker) =>
            `${marker.actorId} ${marker.status ?? "annotation"} ${marker.kind}${marker.foot ? ` ${marker.foot}` : ""}`,
        );
      return `${at.toFixed(3)} s: ${labels.join(" + ")}`;
    };
    const metadata = `Ball owner: ${ownerLabel} · ${frame.interpolated ? "interpolated" : "exact sample"}`;
    status.textContent = `${metadata} | ${actorLines.join(" | ")} | Last marker(s): ${groupLabel(last?.t)} | Next: ${groupLabel(next?.t)}`;
    query("[data-foot-status]").textContent = provider.actors
      .map(({ id }) => {
        const { feet } = frame.players[id]!;
        return `${id}: L ${feet.left.state}, R ${feet.right.state}`;
      })
      .join(" · ");
    query("[data-diag-status]").textContent = "synthetic diagnostic / supplied annotations";
    query("[data-diag-ball]").textContent = metadata;
    query("[data-diag-root]").textContent = provider.actors
      .map(
        ({ id }) =>
          `${id} root ${frame.players[id]!.groundAnchor.map((v) => v.toFixed(3)).join(",")}`,
      )
      .join(" · ");
    query("[data-diag-feet]").textContent = actorLines.join(" · ");
  };
  selection.addEventListener("change", activate);
  diagnostic.addEventListener("change", activate);
  size.addEventListener("change", activate);
  pairButton.addEventListener("click", activate);
  clipButton.addEventListener("click", () => {
    if (provider !== null) restoreClip();
  });
  scrub.addEventListener("input", () => scene.seek(Number(scrub.value)));
  markerSelect.addEventListener("change", () => {
    const marker = provider?.markers.find(({ id }) => id === markerSelect.value);
    if (marker) scene.seek(marker.t * 1000);
    markerSelect.value = "";
  });
  return {
    activate,
    deactivate,
    active: () => provider !== null,
    selectionId: () => provider?.id ?? null,
    refresh,
  };
}
