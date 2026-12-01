const params = new URLSearchParams(window.location.search);
const clipLab = params.get("lab") === "clip";
const renderLab =
  clipLab ||
  window.location.pathname === "/render-lab" ||
  ["state", "move", "outcome", "path"].some((key) => params.has(key));

await import(renderLab ? (clipLab ? "./render-lab-clip.ts" : "./render-lab.ts") : "./explorer.ts");
