const params = new URLSearchParams(window.location.search);
const renderLab =
  window.location.pathname === "/render-lab" ||
  ["state", "move", "outcome", "path"].some((key) => params.has(key));

await import(renderLab ? "./render-lab.ts" : "./explorer.ts");
