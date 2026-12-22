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
  addEdge,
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
  examples,
  kinds,
  readCharts,
  storageKey,
  technique,
  type Chart,
  type Technique,
} from "./data";
import "@xyflow/react/dist/style.css";
import "./style.css";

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
  | { type: "node"; node: Technique; parent?: string };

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
    alert("저장한 차트를 읽을 수 없습니다. 예시 차트를 엽니다.");
  }
  return examples();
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
  const canvas = useRef<HTMLDivElement>(null);
  const flow = useReactFlow<Technique>();
  const chart = charts[index];
  const node = editor?.type === "node" ? editor.node : undefined;
  const existing = chart.nodes.some(n => n.id === node?.id);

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
  function create(parent?: Technique) {
    const rect = canvas.current!.getBoundingClientRect();
    const center = flow.screenToFlowPosition({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
    const x = parent ? parent.position.x + 294 : center.x - 99;
    let y = parent ? parent.position.y : center.y - 45;
    while (
      chart.nodes.some(
        n =>
          Math.abs(n.position.x - x) < 210 && Math.abs(n.position.y - y) < 108
      )
    )
      y += 146;
    setEditor({
      type: "node",
      node: technique("", 0, x, y),
      parent: parent?.id,
    });
  }
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title")).trim();
    if (!title) return;
    if (editor?.type === "newChart") {
      save([
        ...charts,
        { title, id: crypto.randomUUID(), nodes: [], edges: [] },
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
      const nodes = existing
        ? chart.nodes.map(n => (n.id === entry.id ? entry : n))
        : [...chart.nodes, entry];
      const edges = editor.parent
        ? [
            ...chart.edges,
            {
              id: crypto.randomUUID(),
              source: editor.parent,
              target: entry.id,
            },
          ]
        : chart.edges;
      update({ nodes, edges });
      if (event.nativeEvent.submitter?.getAttribute("name") === "next") {
        create(entry);
        return;
      }
      if (!existing)
        flow.setCenter(entry.position.x + 99, entry.position.y + 45, {
          zoom: flow.getZoom(),
          duration: 250,
        });
    }
    setEditor(undefined);
  }
  function remove() {
    if (
      !confirm(
        node ? "이 기술과 연결을 삭제할까요?" : "차트 전체를 삭제할까요?"
      )
    )
      return;
    if (node)
      update({
        nodes: chart.nodes.filter(n => n.id !== node.id),
        edges: chart.edges.filter(
          e => e.source !== node.id && e.target !== node.id
        ),
      });
    else {
      save(charts.filter(c => c !== chart));
      select(0);
    }
    setEditor(undefined);
  }
  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(charts, null, 2)], { type: "application/json" })
    );
    link.download = "matflow.json";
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
      alert("MatFlow에서 내보낸 JSON 파일을 선택하세요.");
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
              <button onClick={download}>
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
          <button className="primary" onClick={() => create()}>
            <Plus />
            기술 추가
          </button>
        </header>
        <div ref={canvas} className="canvas">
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
            nodesConnectable={!hand}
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
            onConnect={connection =>
              update({
                edges: addEdge(
                  { ...connection, id: crypto.randomUUID() },
                  chart.edges
                ),
              })
            }
            onEdgeClick={(_, edge) => {
              if (!hand && confirm("연결을 삭제할까요?"))
                update({ edges: chart.edges.filter(e => e.id !== edge.id) });
            }}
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
            {!chart.nodes.length && (
              <button className="empty" onClick={() => create()}>
                <Plus />첫 기술 추가
              </button>
            )}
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
                : node
                  ? existing
                    ? "기술 편집"
                    : "기술 추가"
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
                  카드를 눌러 메모를 작성하거나 다음 기술을 추가하세요. 카드를
                  끌어 위치를 바꿀 수 있습니다.
                </p>
                <p>
                  오른쪽 점을 다른 카드의 왼쪽 점까지 끌면 연결됩니다. 연결선을
                  누르면 삭제할 수 있습니다.
                </p>
                <p>
                  빈 공간을 끌어 이동하고 두 손가락이나 마우스 휠로 확대하세요.
                  기록은 이 브라우저에 저장됩니다. 다른 기기에서는 내보낸 파일을
                  불러오세요.
                </p>
              </>
            ) : (
              <>
                <label>
                  이름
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
                        {kinds.map((k, i) => (
                          <option key={k} value={i}>
                            {k}
                          </option>
                        ))}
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
                  {(existing ||
                    (editor.type === "chart" && charts.length > 1)) && (
                    <button type="button" title="삭제" onClick={remove}>
                      <Trash2 />
                    </button>
                  )}
                  {existing && (
                    <button name="next" type="submit">
                      <Plus />
                      다음 기술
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
