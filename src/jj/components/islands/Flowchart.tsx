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
  type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/base.css";
import type { Course } from "../../lib/types";
import { buildGraph, layout, type FlowNode } from "../../lib/graph";
import { $activeStep, $tab } from "../../lib/stores";
import { CourseContext } from "./CourseContext";
import { nodeTypes } from "./nodes";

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
  const hasLinks = useMemo(
    () => Object.values(course.nodes).some(n => n.type === "link"),
    [course]
  );
  const [nodes, setNodes, onNodesChange] = useNodesState<FlowNode>(
    layout(graph.nodes, graph.edges)
  );
  const [focus, setFocus] = useState<string | null>(activeStep);
  const [pass, setPass] = useState(0);
  const viewed = useRef(false);
  const [ready, setReady] = useState(false);
  const initialized = useNodesInitialized();
  const { fitView, setCenter, getInternalNode, getZoom } = useReactFlow();

  // 실제 렌더된 크기로 다시 배치 (처음 1회)
  useEffect(() => {
    if (!initialized) return;
    setNodes(ns => layout(ns, graph.edges));
    setPass(p => p + 1);
  }, [initialized, graph.edges, setNodes]);

  // 노드를 화면 가운데로 (상세 패널이 열려 있으면 패널 왼쪽 영역의 가운데로)
  const centerOn = useCallback(
    (id: string, withDrawer: boolean, duration = 400) => {
      const n = getInternalNode(id);
      if (!n) return;
      const zoom = Math.max(getZoom(), 0.9);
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

  useEffect(() => {
    if (!pass) return;
    const first = !viewed.current;
    const raf = requestAnimationFrame(() => {
      viewed.current = true;
      if (first && activeStep) centerOn(activeStep, true, 0);
      else fitView({ ...FIT, duration: first ? 0 : 250 });
      setReady(true);
    });
    return () => cancelAnimationFrame(raf);
  }, [pass, fitView]);

  // 목록/검색/다음 버튼 등으로 선택이 바뀌면 그 노드로 이동
  useEffect(() => {
    if (!activeStep) return;
    setFocus(activeStep);
    if (viewed.current && tab === "flow") centerOn(activeStep, true);
  }, [activeStep]);

  // 목록 탭에서 돌아오면 다시 맞춤
  useEffect(() => {
    if (tab === "flow" && viewed.current)
      requestAnimationFrame(() => fitView(FIT));
  }, [tab, fitView]);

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
  const viewEdges: Edge[] = useMemo(
    () =>
      graph.edges.map(e => ({
        ...e,
        type: "smoothstep",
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
    [graph.edges, lit]
  );

  return (
    <div className={ready ? "flow-wrap ready" : "flow-wrap"}>
      <ReactFlow
        nodes={viewNodes}
        edges={viewEdges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onNodeClick={(_, n) => {
          if (n.type === "ref" && n.data.refTo) {
            centerOn(n.data.refTo, !!activeStep);
            setFocus(n.data.refTo);
            return;
          }
          setFocus(n.id);
          if (n.type === "step") $activeStep.set(n.id);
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
        <Controls showInteractive={false} position="bottom-left" />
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
        {hasLinks && (
          <span>
            <i className="lg lg-link" /> 다른 코스
          </span>
        )}
      </div>
      <p className="flow-hint">할 일을 클릭하면 명령어와 상세 내용이 열려요</p>
    </div>
  );
}
