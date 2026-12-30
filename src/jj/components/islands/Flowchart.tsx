import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "@nanostores/react";
import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useNodesInitialized,
  useNodesState,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/base.css";
import type { Course } from "../../lib/types";
import {
  buildGraph,
  layout,
  type FlowEdge,
  type FlowNode,
} from "../../lib/graph";
import { $activeStep, $tab, loadZoom, saveZoom } from "../../lib/stores";
import { CourseContext } from "./CourseContext";
import { edgeTypes, nodeTypes } from "./nodes";

/** 코스 플로우차트 아일랜드 (client:only="react") */
export default function Flowchart({ course }: { course: Course }) {
  return (
    <CourseContext.Provider
      value={{ courseId: course.id, color: course.color }}
    >
      <ReactFlowProvider>
        <FlowInner course={course} />
      </ReactFlowProvider>
    </CourseContext.Provider>
  );
}

const DRAWER_W = 420;
/** fitView 여백(px — React Flow는 숫자를 픽셀로 읽는다). 위: 범례, 아래: 안내 문구 자리 */
const FIT = {
  padding: { top: 64, bottom: 44, left: 40, right: 40 },
  maxZoom: 1.1,
};

function FlowInner({ course }: { course: Course }) {
  const activeStep = useStore($activeStep);
  const tab = useStore($tab);
  const graph = useMemo(() => buildGraph(course), [course]);
  // 범례의 "다른 코스" 견본: 이 차트에 나오는 색마다 하나씩
  const linkColors = useMemo(
    () => [
      ...new Set(Object.values(course.nodes).flatMap(n => n.toColor ?? [])),
    ],
    [course]
  );
  const [initial] = useState(() => layout(graph.nodes, graph.edges));
  const [nodes, setNodes, onNodesChange] = useNodesState<FlowNode>(
    initial.nodes
  );
  const [edges, setEdges] = useState<FlowEdge[]>(initial.edges);
  const [focus, setFocus] = useState<string | null>(activeStep);
  const [pass, setPass] = useState(0);
  const viewed = useRef(false);
  const [ready, setReady] = useState(false);
  const initialized = useNodesInitialized();
  const {
    fitView,
    setCenter,
    setViewport,
    zoomTo,
    getInternalNode,
    getNodes,
    getNodesBounds,
    getZoom,
  } = useReactFlow<FlowNode>();
  const wrap = useRef<HTMLDivElement>(null);
  /** 방금 차트에서 직접 누른 노드. 이미 보고 있는 노드라서 화면을 옮기지 않는다 */
  const clicked = useRef<string | null>(null);
  /** 목록 탭에 있는 동안 선택이 바뀌었는지 */
  const missed = useRef(false);
  const zoomStart = useRef(0);
  const zoomedByButton = useRef(false);

  // 실제 렌더된 크기로 다시 배치 (처음 1회)
  useEffect(() => {
    if (!initialized) return;
    const next = layout(getNodes(), graph.edges);
    setNodes(next.nodes);
    setEdges(next.edges);
    setPass(p => p + 1);
  }, [initialized, graph.edges, getNodes, setNodes]);

  // 노드를 화면 가운데로 (상세 패널이 열려 있으면 패널 왼쪽 영역의 가운데로)
  const centerOn = useCallback(
    (id: string, withDrawer: boolean, duration = 400) => {
      const n = getInternalNode(id);
      if (!n) return;
      const zoom = loadZoom() ?? Math.max(getZoom(), 0.9);
      const { x, y } = n.internals.positionAbsolute;
      const drawer = withDrawer && window.innerWidth > 900 ? DRAWER_W : 0;
      setCenter(
        x + (n.measured.width ?? 0) / 2 + drawer / 2 / zoom,
        y + (n.measured.height ?? 0) / 2,
        { zoom, duration }
      );
    },
    [getInternalNode, getZoom, setCenter]
  );

  // 처음 보여줄 위치: 기억한 배율이 없으면 전체를 화면에 맞추고,
  // 있으면 그 배율로 연다 (화면보다 크면 시작 노드가 보이는 위쪽부터)
  const showAll = useCallback(
    (duration: number) => {
      const zoom = loadZoom();
      const start = getNodes()[0];
      if (zoom === null || !wrap.current || !start) {
        fitView({ ...FIT, duration });
        return;
      }
      const { clientWidth: W, clientHeight: H } = wrap.current;
      const { top, bottom, left, right } = FIT.padding;
      const b = getNodesBounds(getNodes());
      const [w, h] = [b.width * zoom, b.height * zoom];
      const startX = start.position.x + (start.measured?.width ?? 0) / 2;
      const x =
        w <= W - left - right
          ? (W - w) / 2 - b.x * zoom
          : Math.min(
              left - b.x * zoom,
              Math.max(
                W - right - (b.x + b.width) * zoom,
                W / 2 - startX * zoom
              )
            );
      const spare = Math.max(0, H - top - bottom - h);
      setViewport({ x, y: top + spare / 2 - b.y * zoom, zoom }, { duration });
    },
    [fitView, getNodes, getNodesBounds, setViewport]
  );

  useEffect(() => {
    if (!pass) return;
    const first = !viewed.current;
    const raf = requestAnimationFrame(() => {
      viewed.current = true;
      if (first && activeStep) centerOn(activeStep, true, 0);
      else showAll(first ? 0 : 250);
      setReady(true);
    });
    return () => cancelAnimationFrame(raf);
  }, [pass, showAll]);

  // 목록/검색/다음 버튼 등으로 선택이 바뀌면 그 노드로 이동 (차트에서 직접 누른 것은 제외)
  useEffect(() => {
    const byClick = clicked.current === activeStep;
    clicked.current = null;
    if (!activeStep) return;
    setFocus(activeStep);
    if (byClick || !viewed.current) return;
    if (tab === "flow") centerOn(activeStep, true);
    else missed.current = true;
  }, [activeStep]);

  // 목록 탭에서 돌아오면 다시 맞춤. 직접 바꾼 배율이 있으면 보던 화면을 그대로 둔다
  useEffect(() => {
    if (tab !== "flow" || !viewed.current) return;
    const moveTo = missed.current ? activeStep : null;
    missed.current = false;
    requestAnimationFrame(() => {
      if (loadZoom() === null) fitView(FIT);
      else if (moveTo) centerOn(moveTo, true, 0);
    });
  }, [tab, fitView]);

  // 브라우저 뒤로 가기로 되살아난 페이지에도 그사이 바뀐 배율을 적용
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      const zoom = loadZoom();
      if (e.persisted && zoom !== null) zoomTo(zoom);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [zoomTo]);

  // 포커스된 노드와 그 앞뒤(조건 노드는 한 칸 더) 강조
  const lit = useMemo(() => {
    if (!focus) return null;
    const out = new Map<string, string[]>();
    const inc = new Map<string, string[]>();
    for (const e of graph.edges) {
      out.set(e.source, [...(out.get(e.source) ?? []), e.target]);
      inc.set(e.target, [...(inc.get(e.target) ?? []), e.source]);
    }
    const isCond = (id: string) => id.startsWith("__cond");
    const refs = graph.nodes.filter(n => n.data.refTo);
    const set = new Set([focus]);
    const walk = (id: string, m: Map<string, string[]>) => {
      for (const n of m.get(id) ?? []) {
        set.add(n);
        if (isCond(n)) for (const nn of m.get(n) ?? []) set.add(nn);
      }
    };
    walk(focus, out);
    walk(focus, inc);
    for (const r of refs) {
      if (set.has(r.id) && r.data.refTo) set.add(r.data.refTo);
      if (r.data.refTo === focus) set.add(r.id);
    }
    return set;
  }, [focus, graph]);

  const viewNodes = useMemo(
    () =>
      nodes.map(n => ({
        ...n,
        data: {
          ...n.data,
          dim: !!lit && !lit.has(n.id),
          focus: n.id === focus,
        },
      })),
    [nodes, lit, focus]
  );
  const viewEdges: FlowEdge[] = useMemo(
    () =>
      edges.map(e => ({
        ...e,
        className: [
          e.className,
          lit && !(lit.has(e.source) && lit.has(e.target))
            ? "is-dim"
            : lit
              ? "is-lit"
              : "",
        ]
          .filter(Boolean)
          .join(" "),
      })),
    [edges, lit]
  );

  return (
    <div ref={wrap} className={ready ? "flow-wrap ready" : "flow-wrap"}>
      <ReactFlow
        nodes={viewNodes}
        edges={viewEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onNodeClick={(_, n) => {
          if (n.type === "ref" && n.data.refTo) {
            centerOn(n.data.refTo, !!activeStep);
            setFocus(n.data.refTo);
            return;
          }
          setFocus(n.id);
          if (n.type === "step" || n.type === "link") {
            clicked.current = n.id;
            $activeStep.set(n.id);
          }
        }}
        onMoveStart={(_, v) => (zoomStart.current = v.zoom)}
        onMoveEnd={(e, v) => {
          // 코드가 옮긴 것(e가 없음)과 배율이 그대로인 이동은 기억하지 않는다
          if (zoomedByButton.current || (e && v.zoom !== zoomStart.current))
            saveZoom(v.zoom);
          zoomedByButton.current = false;
        }}
        onPaneClick={() => setFocus(null)}
        nodesDraggable={false}
        zoomOnScroll={false}
        nodesConnectable={false}
        edgesFocusable={false}
        minZoom={0.2}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={18}
          size={1.4}
          color="var(--flow-dot)"
        />
        <Controls
          showInteractive={false}
          position="bottom-left"
          fitViewOptions={FIT}
          onZoomIn={() => (zoomedByButton.current = true)}
          onZoomOut={() => (zoomedByButton.current = true)}
          onFitView={() => saveZoom(null)}
        />
      </ReactFlow>

      <div className="flow-legend">
        <span>
          <i className="lg lg-state" /> 상태
        </span>
        <span>
          <i className="lg lg-condition" /> 조건
        </span>
        <span>
          <i className={`lg lg-step tone-${course.color}`} /> 할 일
        </span>
        {linkColors.length > 0 && (
          <span>
            {linkColors.map(c => (
              <i key={c} className={`lg lg-link tone-${c}`} />
            ))}{" "}
            다른 코스
          </span>
        )}
      </div>
      <p className="flow-hint">할 일이나 다른 코스를 클릭하면 설명이 열려요</p>
    </div>
  );
}
