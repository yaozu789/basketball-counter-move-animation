import { mkdirSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import type { Matchup } from "../schema/index.ts";
import { offered, resolveTier } from "./validate/coverage.ts";
import { targetOf } from "./validate/graph.ts";
import { runAll } from "./validate/run.ts";

// Usage: npm run map [-- <kb root>]. Writes evidence/map-<name>.html. Default matchup: DECISIONS Y-14.
const root = resolve(process.argv[2] ?? process.cwd());
const name = root === process.cwd() ? "repo" : basename(root);
const DEFAULT_MATCHUP: Matchup = {
  quickness: "even",
  size_length: "even",
  strength: "even",
  strong_hand_handle: "even",
  weak_hand_handle: "even",
  shooting_threat: "streaky",
  scouted_strong_hand: "known",
  strong_hand: {},
};

const { kb, findings } = runAll(root);
const start = [...kb.scenarios.values()][0]?.start_state;

const depth = new Map<string, number>();
if (start !== undefined) {
  const queue: string[] = [start];
  depth.set(start, 0);
  while (queue.length > 0) {
    const sid = queue.shift()!;
    for (const m of kb.moves.values()) {
      if (!m.from_states.includes(sid)) continue;
      for (const o of m.outcomes) {
        const t = targetOf(kb, o);
        if (t !== null && !depth.has(t)) {
          depth.set(t, depth.get(sid)! + 1);
          queue.push(t);
        }
      }
    }
  }
}

const states = [...kb.states.values()].map((s) => ({
  id: s.id,
  label: s.label,
  description: s.description,
  decider: s.decider,
  window: s.window,
  depth: depth.get(s.id) ?? -1,
  players: s.players,
  ball: s.ball,
  moves: offered(kb, s, DEFAULT_MATCHUP).map((m) => ({
    id: m.id,
    name: m.name,
    why: m.why,
    side: m.side,
    legality: m.legality,
    draft: m.verification.status !== "sourced",
    reads: m.reads,
    matchup: m.matchup,
    outcomes: m.outcomes.map((o) => ({
      key: o.key,
      label: o.label,
      tier: resolveTier(kb, m, o, DEFAULT_MATCHUP, s),
      estimate: o.likelihood !== undefined && o.likelihood.base_claims.length === 0,
      to: o.next_state ?? null,
      terminal: o.terminal ?? (o.reset === undefined ? null : `reset: ${o.reset}`),
      shifts: o.likelihood?.shifts ?? [],
    })),
  })),
  hidden: [...kb.moves.values()]
    .filter((m) => m.from_states.includes(s.id) && !offered(kb, s, DEFAULT_MATCHUP).includes(m))
    .map((m) => ({ id: m.id, name: m.name, matchup: m.matchup })),
}));
const errors = findings.filter((f) => f.severity === "error").length;
const data = { name, start, errors, matchup: DEFAULT_MATCHUP, states };

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>State map: ${name}</title>
<style>
:root{--bg:#0b0d12;--panel:#141821;--line:#2a3140;--text:#e8ecf2;--dim:#8a93a3;--o:#e8772e;--d:#3b82f6;--warn:#e5c07b}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:14px/1.45 ui-sans-serif,system-ui,sans-serif;display:grid;grid-template-columns:1fr 380px;height:100vh}
header{position:absolute;left:16px;top:12px;color:var(--dim);font-size:12px}header b{color:var(--text)}
#map{overflow:auto;padding:48px 16px 16px}svg text{fill:var(--text);font-size:12px}
.node rect{fill:var(--panel);stroke-width:2;cursor:pointer}.node.sel rect{fill:#1f2633}
.edge{stroke:var(--line);fill:none;stroke-width:1.5}.edge.hi{stroke:var(--text)}
aside{background:var(--panel);border-left:1px solid var(--line);overflow:auto;padding:16px}
h2{margin:0 0 4px;font-size:18px}.sub{color:var(--dim);font-size:12px;margin-bottom:12px}
.move{border:1px solid var(--line);border-radius:6px;padding:8px;margin:8px 0}.move .n{font-weight:600}
.chip{display:inline-block;border:1px solid var(--line);border-radius:10px;padding:1px 8px;margin:4px 4px 0 0;font-size:12px;cursor:default}
.chip.go{cursor:pointer}.chip.est{border-style:dotted;border-color:#6b7385}.flag{color:var(--warn);font-size:11px;margin-left:6px}
.reads{font-size:12px;color:var(--dim);margin-top:8px}.reads b{color:var(--text);font-weight:500}
.o{color:var(--o)}.d{color:var(--d)}
@media (max-width:800px){body{grid-template-columns:1fr;grid-template-rows:60vh 40vh}}
</style></head><body>
<header><b>State map</b> · ${name} · default matchup (all even, streaky shooter, strong hand scouted) · ${errors} validator errors · orange = attacker decides, blue = defender decides · dotted chip = estimated tier</header>
<div id="map"></div><aside id="panel"><div class="sub">Click a state.</div></aside>
<script>
const DATA = ${JSON.stringify(data)};
const W=170,H=46,GX=230,GY=74;
const byId=Object.fromEntries(DATA.states.map(s=>[s.id,s]));
const cols={};DATA.states.forEach(s=>{(cols[s.depth]??=[]).push(s)});
Object.values(cols).forEach(c=>c.forEach((s,i)=>{s.x=20+Math.max(0,s.depth)*GX;s.y=20+i*GY}));
const maxX=Math.max(...DATA.states.map(s=>s.x))+W+40,maxY=Math.max(...DATA.states.map(s=>s.y))+H+40;
const ns="http://www.w3.org/2000/svg";
const svg=document.createElementNS(ns,"svg");svg.setAttribute("width",maxX);svg.setAttribute("height",maxY);
const el=(t,a,p=svg)=>{const e=document.createElementNS(ns,t);for(const k in a)e.setAttribute(k,a[k]);p.appendChild(e);return e};
const edges=[];
DATA.states.forEach(s=>s.moves.forEach(m=>m.outcomes.forEach(o=>{
  const t=o.to?byId[o.to]:(o.terminal&&o.terminal.startsWith("reset")?byId[DATA.start]:null);if(!t)return;
  const x1=s.x+W,y1=s.y+H/2,x2=t.x,y2=t.y+H/2,back=x2<=x1;
  const d=back?\`M\${s.x+W/2},\${s.y+H} C\${s.x+W/2},\${maxY-10} \${t.x+W/2},\${maxY-10} \${t.x+W/2},\${t.y+H}\`:\`M\${x1},\${y1} C\${x1+40},\${y1} \${x2-40},\${y2} \${x2},\${y2}\`;
  edges.push({from:s.id,to:t.id,e:el("path",{d,class:"edge"})});
})));
DATA.states.forEach(s=>{
  const g=el("g",{class:"node",transform:\`translate(\${s.x},\${s.y})\`});g.dataset.id=s.id;
  el("rect",{width:W,height:H,rx:6,stroke:s.decider==="ball_handler"?"var(--o)":"var(--d)"},g);
  const t1=el("text",{x:10,y:19},g);t1.textContent=s.label;
  const t2=el("text",{x:10,y:35,style:"fill:var(--dim);font-size:11px"},g);t2.textContent=s.id+(s.window!=="decision"?" · "+s.window:"");
  g.addEventListener("click",()=>show(s.id));
});
document.getElementById("map").appendChild(svg);
const fmt=o=>Object.entries(o||{}).map(([k,v])=>typeof v==="object"&&!Array.isArray(v)?k+": {"+fmt(v)+"}":k+"="+(Array.isArray(v)?v.join("|"):v)).join(", ");
function show(id){
  const s=byId[id];document.querySelectorAll(".node").forEach(n=>n.classList.toggle("sel",n.dataset.id===id));
  edges.forEach(x=>x.e.classList.toggle("hi",x.from===id));
  const side=s.decider==="ball_handler"?'<span class="o">attacker</span>':'<span class="d">defender</span>';
  let h=\`<h2>\${s.label}</h2><div class="sub">\${s.id} · \${side} decides · \${s.window} window</div><div>\${s.description}</div>\`;
  h+='<div class="reads">'+Object.entries(s.players).map(([pid,p])=>\`<div><b>\${pid}</b> (\${p.role}): \${fmt(Object.fromEntries(Object.entries(p).filter(([k])=>k!=="role")))}</div>\`).join("")+\`<div><b>ball</b>: \${fmt(s.ball)}</div></div>\`;
  h+=\`<h3>Moves offered (\${s.moves.length})</h3>\`;
  for(const m of s.moves){
    h+=\`<div class="move"><span class="n \${m.side==="ball_handler"?"o":"d"}">\${m.name}</span>\${m.draft?'<span class="flag">draft</span>':''}\${m.legality==="illegal"?'<span class="flag">illegal (foul risk)</span>':''}<div class="sub" style="margin:2px 0">\${m.why} · \${m.id}</div>\`;
    for(const o of m.outcomes){const dest=o.to?o.to:o.terminal;h+=\`<span class="chip \${o.to?"go":""} \${o.estimate?"est":""}" data-to="\${o.to??""}" title="\${o.shifts.map(x=>fmt(x.when)+" "+(x.step>0?"+1":"-1")).join("; ")}">\${o.label}\${o.tier?" · "+o.tier:""} → \${dest}</span>\`}
    h+=\`<div class="reads">reads: \${fmt(m.reads)||"none"}<br>matchup: \${fmt(m.matchup)||"any"}</div></div>\`;
  }
  if(s.hidden.length)h+='<div class="reads">Not offered under this matchup: '+s.hidden.map(m=>\`\${m.name} (needs \${fmt(m.matchup)})\`).join("; ")+'</div>';
  const p=document.getElementById("panel");p.innerHTML=h;
  p.querySelectorAll(".chip.go").forEach(c=>c.addEventListener("click",()=>show(c.dataset.to)));
}
if(DATA.start)show(DATA.start);
</script></body></html>
`;

mkdirSync(join(process.cwd(), "evidence"), { recursive: true });
const out = join(process.cwd(), "evidence", `map-${name}.html`);
writeFileSync(out, html);
console.log(`wrote ${out} (${states.length} states, ${errors} validator errors)`);
