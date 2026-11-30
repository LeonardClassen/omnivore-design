import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

// Diagrams page: the overview-diagram kit (diagram.css) on a small sample map.
// The markup and the state classes are the contract; this file is one way to
// drive them (a static page generator can emit the same markup with ~80 lines
// of vanilla JS, as the Company Map in omnivore-meta does).

type Status = "live" | "building" | "planned" | "external" | "retired";
type Node = {
  id: string; name: string; sub: string; band: string; group?: string; status: Status; what: string;
  links?: [string, string][]; // [target id, relation label]
};
type Flow = { id: string; name: string; sum: string; steps: [string, string, string][] }; // [node, text, wire label]

const STATUS: Record<Status, string> = {
  live: "live", building: "built or in build", planned: "decided, not running", external: "someone else's", retired: "retired",
};
const BANDS = [
  { id: "people", name: "People", note: "who decides" },
  { id: "agents", name: "Agents", note: "who works" },
  { id: "platform", name: "Platform", note: "where it lives" },
  { id: "machines", name: "Machines", note: "the metal" },
];
const NODES: Node[] = [
  { id: "operator", name: "Operator", sub: "approves, steers", band: "people", status: "live", what: "Decides on cards and reviews pull requests.", links: [["chat", "asks in"]] },
  { id: "supplier", name: "Supplier", sub: "ships parts", band: "people", status: "external", what: "Delivers parts against orders." },
  { id: "chat", name: "Chat", sub: "Matrix room", band: "agents", group: "Channels", status: "live", what: "Where people and agents talk.", links: [["worker", "wakes"]] },
  { id: "worker", name: "Worker", sub: "runs tickets", band: "agents", group: "Agents", status: "building", what: "Picks a ready ticket and opens a pull request.", links: [["forge", "pushes to"]] },
  { id: "planner", name: "Planner", sub: "orders the roadmap", band: "agents", group: "Agents", status: "planned", what: "Proposes the next order of strands." },
  { id: "forge", name: "Forge", sub: "repos, tickets, CI", band: "platform", group: "Services", status: "live", what: "Holds code and tickets; runs CI.", links: [["runner", "dispatches to"]] },
  { id: "wiki", name: "Wiki", sub: "old notes", band: "platform", group: "Services", status: "retired", what: "Replaced by docs in the repos." },
  { id: "runner", name: "CI runner", sub: "builds, tests", band: "machines", status: "live", what: "Runs the jobs the forge dispatches.", links: [["plc", "flashes (gated)"]] },
  { id: "plc", name: "PLC", sub: "plant controller", band: "machines", status: "live", what: "Drives the plant; changed only by a gated flash." },
];
const FLOWS: Flow[] = [
  {
    id: "ticket", name: "Ticket to merge", sum: "A ticket travels from a request to a merged change.",
    steps: [["operator", "asks for the change", ""], ["chat", "carries the request", "asks"], ["worker", "builds it test-first", "wakes"], ["forge", "runs CI on the pull request", "pushes"], ["operator", "reviews and merges", "review"]],
  },
  {
    id: "flash", name: "Release to plant", sum: "A merged build reaches the controller.",
    steps: [["forge", "tags the release", ""], ["runner", "builds the image", "dispatch"], ["plc", "gets flashed after a typed confirm", "flash"]],
  },
];
const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));

function related(id: string): [string, string][] {
  const out = new Map<string, string>();
  for (const [t, l] of byId[id].links ?? []) out.set(t, l);
  for (const n of NODES) for (const [t, l] of n.links ?? []) if (t === id) out.set(n.id, l);
  return [...out];
}

type Sel = { node: string | null; flow: string | null };
type Wire = { d: string; soft: boolean; label: string; lx: number; ly: number };

export function Diagrams() {
  const [sel, setSel] = useState<Sel>({ node: null, flow: null });
  const [wires, setWires] = useState<Wire[]>([]);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const mapRef = useRef<HTMLDivElement>(null);
  const clear = useCallback(() => setSel({ node: null, flow: null }), []);

  // Esc does what the × does.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") clear(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [clear]);

  const flow = FLOWS.find((f) => f.id === sel.flow) ?? null;
  const pairs: [string, string, boolean, string][] = sel.node
    ? related(sel.node).map(([r, l]) => [sel.node!, r, false, l])
    : flow
      ? flow.steps.flatMap(([id, , l], i) => (i > 0 && flow.steps[i - 1][0] !== id ? [[flow.steps[i - 1][0], id, true, `${i + 1} · ${l}`]] : [])) as [string, string, boolean, string][]
      : [];

  const draw = useCallback(() => {
    const map = mapRef.current; if (!map) return;
    const b = map.getBoundingClientRect(); setBox({ w: b.width, h: b.height });
    const el = (id: string) => map.querySelector<HTMLElement>(`[data-node="${id}"]`)!.getBoundingClientRect();
    setWires(pairs.map(([a, z, seq, label]) => {
      const A = el(a), B = el(z);
      const x1 = A.left + A.width / 2 - b.left; let y1 = A.top + A.height / 2 - b.top;
      const x2 = B.left + B.width / 2 - b.left; let y2 = B.top + B.height / 2 - b.top;
      if (Math.abs(y2 - y1) > 20) {
        if (y2 > y1) { y1 = A.bottom - b.top; y2 = B.top - b.top; } else { y1 = A.top - b.top; y2 = B.bottom - b.top; }
        const my = (y1 + y2) / 2;
        return { d: `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`, soft: !seq, label, lx: (x1 + x2) / 2, ly: my };
      }
      // same row: arc over the top
      const ya = A.top - b.top, yb = B.top - b.top, c1 = ya - 28, c2 = yb - 28;
      return { d: `M${x1},${ya} C${x1},${c1} ${x2},${c2} ${x2},${yb}`, soft: !seq, label,
        lx: (x1 + x2) / 2, ly: 0.125 * ya + 0.375 * c1 + 0.375 * c2 + 0.125 * yb };
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel]);
  useLayoutEffect(() => { draw(); }, [draw]);
  useEffect(() => {
    let raf = 0; const onResize = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
    window.addEventListener("resize", onResize); document.fonts?.ready.then(draw);
    return () => window.removeEventListener("resize", onResize);
  }, [draw]);

  const focus = !!(sel.node || sel.flow);
  const relIds = new Set(pairs.flatMap(([a, z]) => [a, z]));
  const steps = new Map<string, string>();
  flow?.steps.forEach(([id], i) => steps.set(id, steps.has(id) ? `${steps.get(id)}·${i + 1}` : String(i + 1)));
  const pickNode = (id: string) => setSel((s) => ({ node: s.node === id ? null : id, flow: null }));
  const pickFlow = (id: string) => setSel((s) => ({ node: null, flow: s.flow === id ? null : id }));

  return (
    <div className="omv-dg-page">
      <header className="omv-dg-header">
        <div>
          <h1 className="omv-dg-title">Diagrams · sample map</h1>
          <p className="omv-dg-sub">The overview-diagram kit (<code>diagram.css</code>): fixed bands, groups, small boxes with a status dot, lines only on tap and labelled, numbered workflows, a details panel with × (or Esc).</p>
        </div>
        <ul className="omv-dg-legend" aria-label="Status legend">
          {(Object.keys(STATUS) as Status[]).map((s) => <li key={s} data-status={s}><i className="omv-dg-dot" />{STATUS[s]}</li>)}
        </ul>
      </header>

      <div className="omv-dg-flows">
        <span className="omv-dg-flows-label">Workflows</span>
        {FLOWS.map((f) => (
          <button key={f.id} type="button" className="omv-dg-flow" aria-pressed={sel.flow === f.id} onClick={() => pickFlow(f.id)}>{f.name}</button>
        ))}
        <button type="button" className="omv-dg-clear" onClick={clear}>Clear</button>
      </div>

      <div className="omv-dg-layout">
        <div className={"omv-dg" + (focus ? " is-focus" : "")} ref={mapRef}>
          <svg className="omv-dg-wires" aria-hidden="true" viewBox={`0 0 ${box.w} ${box.h}`}>
            {wires.map((w, i) => <path key={i} d={w.d} className={w.soft ? "is-soft" : undefined} />)}
            {wires.map((w, i) => w.label && <text key={"t" + i} className="omv-dg-wire-label" x={w.lx} y={w.ly}>{w.label}</text>)}
          </svg>
          {BANDS.map((b) => {
            const groups = new Map<string, Node[]>();
            for (const n of NODES.filter((n) => n.band === b.id)) groups.set(n.group ?? "", [...(groups.get(n.group ?? "") ?? []), n]);
            return (
              <section key={b.id} className="omv-dg-band">
                <div className="omv-dg-band-head"><h2>{b.name}</h2><p>{b.note}</p></div>
                <div className="omv-dg-groups">
                  {[...groups].map(([g, ns]) => (
                    <div key={g} className={"omv-dg-group" + (g ? "" : " is-solo")}>
                      {g && <h3>{g}</h3>}
                      <div className="omv-dg-nodes">
                        {ns.map((n) => (
                          <button key={n.id} type="button" data-node={n.id} data-status={n.status}
                            className={"omv-dg-node" + (sel.node === n.id ? " is-selected" : relIds.has(n.id) && sel.node !== n.id ? " is-related" : "")}
                            onClick={() => pickNode(n.id)}>
                            <i className="omv-dg-dot" />
                            <span>{n.name}<small>{n.sub}</small></span>
                            {steps.has(n.id) && <span className="omv-dg-step">{steps.get(n.id)}</span>}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        <aside className="omv-dg-panel" aria-live="polite" aria-label="Details">
          {sel.node ? <NodePanel id={sel.node} onClose={clear} onNode={pickNode} />
            : flow ? <FlowPanel flow={flow} onClose={clear} onNode={pickNode} />
              : <HomePanel onNode={pickNode} />}
        </aside>
      </div>
      <p className="omv-dg-foot">Sample data. A real page is generated from its model (company, factory: the LikeC4 export; roadmap: the tracker) and names its source and date here.</p>
    </div>
  );
}

function Head({ kind, title, onClose }: { kind: string; title: string; onClose: () => void }) {
  return (
    <div className="omv-dg-panel-head">
      <div><div className="omv-dg-kind">{kind}</div><h2>{title}</h2></div>
      <button type="button" className="omv-dg-panel-close" aria-label="Close details (Esc)" onClick={onClose}>×</button>
    </div>
  );
}

function NodePanel({ id, onClose, onNode }: { id: string; onClose: () => void; onNode: (id: string) => void }) {
  const n = byId[id]; const band = BANDS.find((b) => b.id === n.band)!;
  return (
    <>
      <Head kind={band.name + (n.group ? " · " + n.group : "")} title={n.name} onClose={onClose} />
      <span className="omv-dg-pill" data-status={n.status}><i className="omv-dg-dot" />{STATUS[n.status]}</span>
      <dl className="omv-dg-facts"><dt>Role</dt><dd>{n.sub}</dd></dl>
      <p>{n.what}</p>
      <h4>Connected to</h4>
      <div className="omv-dg-links">
        {related(id).map(([r, l]) => <button key={r} type="button" className="omv-dg-link" onClick={() => onNode(r)}>{l} · {byId[r].name}</button>)}
      </div>
    </>
  );
}

function FlowPanel({ flow, onClose, onNode }: { flow: Flow; onClose: () => void; onNode: (id: string) => void }) {
  return (
    <>
      <Head kind="Workflow" title={flow.name} onClose={onClose} />
      <p>{flow.sum}</p>
      <ol className="omv-dg-steps">
        {flow.steps.map(([id, t], i) => (
          <li key={i}><span><button type="button" className="omv-dg-link" onClick={() => onNode(id)}>{byId[id].name}</button> {t}</span></li>
        ))}
      </ol>
    </>
  );
}

function HomePanel({ onNode }: { onNode: (id: string) => void }) {
  return (
    <>
      <div className="omv-dg-kind">How to read this</div>
      <h2>Start anywhere</h2>
      <p>Each band is one layer, top to bottom. Tap a box to see what it does and what it talks to; the lines and their labels appear only then.</p>
      <p>Pick a workflow to walk it: the numbers on the boxes are the order. × or Esc closes the details.</p>
      <h4>Good first taps</h4>
      <div className="omv-dg-links">
        {["worker", "forge"].map((id) => <button key={id} type="button" className="omv-dg-link" onClick={() => onNode(id)}>{byId[id].name}</button>)}
      </div>
    </>
  );
}
