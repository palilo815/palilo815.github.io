import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef, type SubmitEvent } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Handle,
  Position,
  MarkerType,
  Panel,
  useReactFlow,
  useViewport,
  type NodeProps,
} from "@xyflow/react";
import {
  PanelLeft,
  Plus,
  Minus,
  Maximize,
  Search,
  Download,
  Upload,
  Workflow,
  Check,
  NotebookPen,
  X,
  Pencil,
  Trash2,
  Layers,
  ChevronRight,
  MousePointer2,
  Hand,
  StickyNote,
  CircleHelp,
} from "lucide-react";
import {
  prune,
  kinds,
  readCharts,
  storageKey,
  technique,
  type Chart,
  type Technique,
} from "./data";
import "@xyflow/react/dist/style.css";
import "./style.css";
import { course } from "./course";

function Card({ data }: NodeProps<Technique>) {
  return (
    <div className="card" data-kind={data.kind}>
      <Handle type="target" position={Position.Left} />
      <small>
        <i />
        {kinds[data.kind]}
      </small>
      {data.note && <StickyNote size={15} />}
      <strong>{data.title}</strong>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
const nodeTypes = { technique: Card };
const edgeStyle = {
  type: "smoothstep",
  pathOptions: { borderRadius: 18 },
  markerEnd: {
    type: MarkerType.ArrowClosed,
    width: 16,
    height: 16,
    color: "#93a0b5",
  },
};
type Editor =
  | { type: "chart" | "newChart" | "help" }
  | { type: "branch"; parent: Technique }
  | { type: "node"; node: Technique };

const fitOptions = {
  padding: { x: "24px", y: "90px" },
  maxZoom: 1.2,
  minZoom: 0.15,
} as const;

function Zoom() {
  const { zoom } = useViewport();
  const flow = useReactFlow();
  return (
    <Panel position="bottom-left" className="tools">
      <button title="축소" onClick={() => flow.zoomOut()}>
        <Minus />
      </button>
      <button title="원래 크기" onClick={() => flow.zoomTo(1)}>
        {Math.round(zoom * 100)}%
      </button>
      <button title="확대" onClick={() => flow.zoomIn()}>
        <Plus />
      </button>
      <button title="한 화면에 맞추기" onClick={() => flow.fitView(fitOptions)}>
        <Maximize />
      </button>
    </Panel>
  );
}

function load() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) return readCharts(raw);
  } catch {
    alert("저장한 차트를 읽을 수 없습니다. 강의 차트를 엽니다.");
  }
  return course();
}

function App() {
  const [charts, setCharts] = useState(load);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(innerWidth > 760);
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState<Editor>();
  const [hand, setHand] = useState(false);
  const [status, setStatus] = useState("브라우저 자동 저장");
  const dialog = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [legacy] = useState(() => {
    try {
      return localStorage.getItem("matflow.v1");
    } catch {
      return null;
    }
  });
  const flow = useReactFlow<Technique>();
  const chart = charts[index];
  const node = editor?.type === "node" ? editor.node : undefined;
  const root = chart.nodes[0];
  const isRoot = node?.id === root.id;
  const internal = chart.edges.some(e => e.source === node?.id);
  const allowedKinds = isRoot ? [0] : internal ? [1, 3] : [0, 2];

  useEffect(() => {
    if (editor) dialog.current?.showModal();
    else dialog.current?.close();
  }, [editor]);

  function save(next: Chart[]) {
    setCharts(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setStatus("이 브라우저에 저장됨");
    } catch {
      setStatus("저장 실패 · 파일로 내보내세요");
    }
  }
  function update(patch: Partial<Chart>, persist = true) {
    const next = charts.map(c => (c === chart ? { ...chart, ...patch } : c));
    if (persist) save(next);
    else setCharts(next);
  }
  function select(i: number) {
    setIndex(i);
    setQuery("");
    if (innerWidth <= 760) setOpen(false);
  }
  function addBranch(parent: Technique, form: FormData) {
    const nodes = [...chart.nodes];
    const edges = [...chart.edges];
    const reaction = String(form.get("reaction")).trim();
    const steps: [string, number][] = [];
    if (reaction) steps.push([reaction, 1]);
    steps.push(
      [String(form.get("action")).trim(), 3],
      [String(form.get("result")).trim(), Number(form.get("end"))]
    );
    const x = parent.position.x + 270;
    let y = parent.position.y;
    while (
      nodes.some(
        n =>
          n.position.x > x - 215 &&
          n.position.x < x + steps.length * 270 &&
          Math.abs(n.position.y - y) < 164
      )
    )
      y += 168;
    let source = parent.id;
    steps.forEach(([title, kind], i) => {
      const next = technique(title, kind, x + i * 270, y);
      nodes.push(next);
      edges.push({ id: crypto.randomUUID(), source, target: next.id });
      source = next.id;
    });
    update({ nodes, edges });
    flow.setCenter(x + 100, y + 55, { zoom: flow.getZoom(), duration: 250 });
  }
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (editor?.type === "branch") {
      addBranch(editor.parent, form);
      setEditor(undefined);
      return;
    }
    const title = String(form.get("title")).trim();
    if (!title) return;
    if (editor?.type === "newChart") {
      save([
        ...charts,
        {
          title,
          id: crypto.randomUUID(),
          nodes: [technique(String(form.get("start")).trim(), 0, 0, 0)],
          edges: [],
        },
      ]);
      select(charts.length);
    } else if (editor?.type === "chart") update({ title });
    else if (editor?.type === "node") {
      const entry = {
        ...editor.node,
        data: {
          title,
          kind: Number(form.get("kind")),
          note: String(form.get("note")),
        },
      };
      update({ nodes: chart.nodes.map(n => (n.id === entry.id ? entry : n)) });
      if (event.nativeEvent.submitter?.getAttribute("name") === "next") {
        setEditor({ type: "branch", parent: entry });
        return;
      }
    }
    setEditor(undefined);
  }
  function remove() {
    if (node) {
      const next = prune(chart, node.id);
      if (
        !confirm(
          "선택한 가지와 결과가 없어진 상위 단계를 포함해 카드 " +
            (chart.nodes.length - next.nodes.length) +
            "개를 삭제할까요?"
        )
      )
        return;
      update(next);
    } else {
      if (!confirm("차트 전체를 삭제할까요?")) return;
      save(charts.filter(c => c !== chart));
      select(0);
    }
    setEditor(undefined);
  }
  function download(
    raw = JSON.stringify(charts, null, 2),
    filename = "matflow.json"
  ) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([raw], { type: "application/json" })
    );
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  async function restore(input: HTMLInputElement) {
    const selected = input.files?.[0];
    if (!selected) return;
    input.value = "";
    try {
      const next = readCharts(await selected.text());
      if (confirm("현재 차트 전체를 파일 내용으로 교체할까요?")) {
        save(next);
        select(0);
      }
    } catch {
      alert(
        "상태에서 시작해 상태 또는 서브미션으로 끝나는 트리 차트 JSON을 선택하세요."
      );
    }
  }
  const matches = (title: string) =>
    title.toLowerCase().includes(query.trim().toLowerCase());
  return (
    <>
      {open && (
        <>
          <button
            className="shade"
            aria-label="목록 닫기"
            onClick={() => setOpen(false)}
          />
          <aside>
            <div className="brand">
              <Workflow /> MatFlow
              <button title="목록 닫기" onClick={() => setOpen(false)}>
                <PanelLeft />
              </button>
            </div>
            <label className="search">
              <Search />
              <input
                placeholder="차트 검색"
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
              />
            </label>
            <div className="section">
              내 플로우차트
              <button
                title="새 차트"
                onClick={() => setEditor({ type: "newChart" })}
              >
                <Plus />
              </button>
            </div>
            <nav>
              {charts.map(
                (c, i) =>
                  matches(c.title) && (
                    <button
                      key={c.id}
                      className={index === i ? "active" : ""}
                      onClick={() => select(i)}
                    >
                      <Workflow />
                      <span>{c.title}</span>
                      <small>{c.nodes.length}</small>
                    </button>
                  )
              )}
              {!charts.some(c => matches(c.title)) && (
                <p>검색 결과가 없습니다.</p>
              )}
            </nav>
            <footer>
              {legacy && (
                <button onClick={() => download(legacy, "matflow-v1.json")}>
                  <Download />
                  이전 버전 기록 백업
                </button>
              )}
              <button onClick={() => download()}>
                <Download />
                전체 내보내기
              </button>
              <button onClick={() => file.current?.click()}>
                <Upload />
                파일 불러오기
              </button>
              <input
                hidden
                ref={file}
                type="file"
                accept=".json"
                onChange={e => restore(e.target)}
              />
            </footer>
          </aside>
        </>
      )}
      <section>
        <header>
          <button
            className={open ? "mobile" : ""}
            title="차트 목록"
            onClick={() => setOpen(true)}
          >
            <PanelLeft />
          </button>
          <div className="crumb">
            <Layers />
            플로우차트
            <ChevronRight />
          </div>
          <button
            className="title"
            title="차트 편집"
            onClick={() => setEditor({ type: "chart" })}
          >
            <span>{chart.title}</span>
            <Pencil />
          </button>
          <small className={status.includes("실패") ? "failure" : "saved"}>
            {!status.includes("실패") && <Check />}
            {status}
          </small>
          <button
            className="primary"
            onClick={() => setEditor({ type: "branch", parent: root })}
          >
            <Plus />
            분기 추가
          </button>
        </header>
        <div className="canvas">
          <ReactFlow
            key={chart.id}
            nodes={chart.nodes}
            edges={chart.edges}
            nodeTypes={nodeTypes}
            defaultEdgeOptions={edgeStyle}
            fitView
            fitViewOptions={fitOptions}
            minZoom={0.15}
            nodesDraggable={!hand}
            nodesConnectable={false}
            elementsSelectable={!hand}
            deleteKeyCode={null}
            onNodesChange={changes =>
              update(
                { nodes: changes.applyTo(chart.nodes) },
                changes
                  .toArray()
                  .some(c => c.type === "position" && !c.dragging)
              )
            }
            onEdgesChange={changes =>
              update({ edges: changes.applyTo(chart.edges) }, false)
            }
            onNodeClick={(_, node) => {
              if (!hand) setEditor({ type: "node", node });
            }}
          >
            <Background color="#d6dbe5" gap={20} size={1.2} />
            <Panel position="top-left" className="tools">
              <button
                title="기술 선택 및 이동"
                aria-pressed={!hand}
                onClick={() => setHand(false)}
              >
                <MousePointer2 />
              </button>
              <button
                title="화면 이동"
                aria-pressed={hand}
                onClick={() => setHand(true)}
              >
                <Hand />
              </button>
            </Panel>
            <Panel position="top-right" className="legend">
              {kinds.map((kind, i) => (
                <small key={kind} data-kind={i}>
                  <i />
                  {kind}
                </small>
              ))}
            </Panel>
            <Zoom />
            <Panel position="bottom-right" className="tools">
              <button
                title="사용법"
                onClick={() => setEditor({ type: "help" })}
              >
                <CircleHelp />
              </button>
            </Panel>
          </ReactFlow>
        </div>
      </section>
      <dialog ref={dialog} onCancel={() => setEditor(undefined)}>
        {editor && (
          <form key={node?.id ?? editor.type} onSubmit={submit}>
            <h2>
              <NotebookPen />
              {editor.type === "help"
                ? "사용법"
                : editor.type === "branch"
                  ? "분기 추가"
                  : node
                    ? "카드 편집"
                    : editor.type === "chart"
                      ? "차트 편집"
                      : "새 차트"}
              <button
                type="button"
                title="닫기"
                onClick={() => setEditor(undefined)}
              >
                <X />
              </button>
            </h2>
            {editor.type === "help" ? (
              <>
                <p>
                  새 차트는 시작 상태로 만듭니다. 상단의 분기 추가는 시작
                  상태에서, 카드의 분기 추가는 해당 단계에서 갈라집니다.
                </p>
                <p>
                  상대의 대응은 생략할 수 있습니다. 나의 대처와 결과를 함께
                  저장하세요. 끝 카드는 상태 또는 서브미션입니다. 카드 위치는
                  끌어서 바꿀 수 있습니다.
                </p>
                <p>
                  빈 공간을 끌어 이동하고 두 손가락이나 마우스 휠로 확대하세요.
                  기록은 이 브라우저에 저장됩니다. 다른 기기에서는 내보낸 파일을
                  불러오세요.
                </p>
              </>
            ) : editor.type === "branch" ? (
              <>
                <p>출발 · {editor.parent.data.title}</p>
                <label>
                  상대의 대응 (선택)
                  <input name="reaction" maxLength={50} />
                </label>
                <label>
                  나의 대처
                  <input
                    name="action"
                    required
                    pattern=".*\S.*"
                    maxLength={50}
                  />
                </label>
                <label>
                  결과 유형
                  <select name="end">
                    <option value="0">상태</option>
                    <option value="2">서브미션</option>
                  </select>
                </label>
                <label>
                  결과 이름
                  <input
                    name="result"
                    required
                    pattern=".*\S.*"
                    maxLength={50}
                  />
                </label>
                <button className="primary">저장</button>
              </>
            ) : (
              <>
                {editor.type === "newChart" && (
                  <label>
                    시작 상태
                    <input
                      name="start"
                      required
                      pattern=".*\S.*"
                      maxLength={50}
                    />
                  </label>
                )}
                <label>
                  {node ? "이름" : "차트 이름"}
                  <input
                    autoFocus
                    required
                    pattern=".*\S.*"
                    maxLength={80}
                    name="title"
                    defaultValue={
                      node?.data.title ??
                      (editor.type === "chart" ? chart.title : "")
                    }
                  />
                </label>
                {node && (
                  <>
                    <label>
                      유형
                      <select name="kind" defaultValue={node.data.kind}>
                        {kinds.map(
                          (k, i) =>
                            allowedKinds.includes(i) && (
                              <option key={k} value={i}>
                                {k}
                              </option>
                            )
                        )}
                      </select>
                    </label>
                    <label>
                      수련 메모
                      <textarea
                        rows={5}
                        name="note"
                        defaultValue={node.data.note}
                      />
                    </label>
                  </>
                )}
                <div className="actions">
                  {((node && !isRoot) ||
                    (editor.type === "chart" && charts.length > 1)) && (
                    <button type="button" title="삭제" onClick={remove}>
                      <Trash2 />
                    </button>
                  )}
                  {(isRoot || internal) && (
                    <button name="next" type="submit">
                      <Plus />
                      분기 추가
                    </button>
                  )}
                  <button className="primary">저장</button>
                </div>
              </>
            )}
          </form>
        )}
      </dialog>
    </>
  );
}

createRoot(document.getElementById("matflow")!).render(
  <ReactFlowProvider>
    <App />
  </ReactFlowProvider>
);
