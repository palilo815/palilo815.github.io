import dagre from "@dagrejs/dagre";
import { MarkerType, Position, type Edge, type Node } from "@xyflow/react";
import type { Course, Tone } from "./types";
import { stepsOf } from "./course";
import { findBackLinks } from "./flow-rules";
import { route } from "./route";

export type FlowNodeData = {
  label: string;
  num?: number;
  stepId?: string;
  dim?: boolean;
  focus?: boolean;
  /** ref 노드: 되돌아가는 대상 노드 id */
  refTo?: string;
  /** link 노드: 이동할 주소와 코스 제목·색 */
  href?: string;
  toTitle?: string;
  toColor?: Tone;
};

export type FlowNode = Node<
  FlowNodeData,
  "state" | "step" | "link" | "condition" | "ref"
>;

/** path: layout이 계산한 SVG 경로 */
export type FlowEdge = Edge<{ path: string }, "routed">;

const SIZE = {
  state: { w: 210, h: 52 },
  step: { w: 210, h: 56 },
  link: { w: 210, h: 52 },
  condition: { w: 176, h: 40 },
  ref: { w: 150, h: 32 },
};

/** 코스 정의 → React Flow 노드/엣지 (조건은 중간 노드로 변환) */
export function buildGraph(c: Course): { nodes: FlowNode[]; edges: Edge[] } {
  const nums = new Map(stepsOf(c).map(t => [t.id, t.num]));
  const nodes: FlowNode[] = Object.entries(c.nodes).map(([id, n]) => ({
    id,
    type: n.type,
    position: { x: 0, y: 0 },
    data: {
      label: n.label,
      num: nums.get(id),
      stepId: n.type === "step" ? id : undefined,
      href: n.href,
      toTitle: n.toTitle,
      toColor: n.toColor,
    },
  }));

  const edges: Edge[] = [];
  const condIds = new Map<string, string>();
  const marker = { type: MarkerType.ArrowClosed, width: 16, height: 16 };
  const back = findBackLinks(c.flow);

  c.flow.forEach(([from, target, when], i) => {
    let to = target;
    if (!c.nodes[from] || !c.nodes[to]) return;
    // 되돌아가는 연결은 "↩ 대상" 참조 노드로 끊어서 그린다
    if (back.has(i)) {
      const rid = `__ref${i}`;
      nodes.push({
        id: rid,
        type: "ref",
        position: { x: 0, y: 0 },
        data: { label: c.nodes[to].label, refTo: to },
      });
      to = rid;
    }
    if (!when) {
      edges.push({ id: `e${i}`, source: from, target: to, markerEnd: marker });
      return;
    }
    const ck = `${from}::${when}`;
    let cid = condIds.get(ck);
    if (!cid) {
      cid = `__cond${condIds.size}`;
      condIds.set(ck, cid);
      nodes.push({
        id: cid,
        type: "condition",
        position: { x: 0, y: 0 },
        data: { label: when },
      });
      edges.push({
        id: `e${i}a`,
        source: from,
        target: cid,
        className: "to-cond",
      });
    }
    edges.push({ id: `e${i}b`, source: cid, target: to, markerEnd: marker });
  });

  return { nodes, edges };
}

/** 자동 배치 (위 → 아래)와 화살표 경로. measured 크기가 있으면 그것을 쓴다. */
export function layout(
  nodes: FlowNode[],
  edges: Edge[]
): { nodes: FlowNode[]; edges: FlowEdge[] } {
  const g = new dagre.graphlib.Graph();
  g.setGraph({
    rankdir: "TB",
    nodesep: 28,
    edgesep: 28,
    ranksep: 44,
    marginx: 20,
    marginy: 20,
  });
  g.setDefaultEdgeLabel(() => ({}));
  const sizeOf = (n: FlowNode) => {
    const s = SIZE[n.type ?? "step"];
    return {
      width: n.measured?.width ?? s.w,
      height: n.measured?.height ?? s.h,
    };
  };
  for (const n of nodes) g.setNode(n.id, sizeOf(n));
  const isDashed = (e: Edge) => e.className === "to-cond";
  // 한 노드에서 갈라지는 조건들은 바로 아래 한 줄에 모은다 (긴 선은 조건 뒤에 둔다)
  for (const e of edges)
    g.setEdge(e.source, e.target, { weight: isDashed(e) ? 8 : 1 });
  dagre.layout(g);

  const { y, paths } = route(
    nodes.map(n => {
      const { x, y, width, height } = g.node(n.id);
      return { id: n.id, x, y, w: width, h: height };
    }),
    edges.map(e => ({
      id: e.id,
      source: e.source,
      target: e.target,
      dashed: isDashed(e),
      points: g.edge(e.source, e.target).points,
    }))
  );

  return {
    nodes: nodes.map(n => {
      const { width, height } = sizeOf(n);
      return {
        ...n,
        targetPosition: Position.Top,
        sourcePosition: Position.Bottom,
        position: {
          x: g.node(n.id).x - width / 2,
          y: y.get(n.id)! - height / 2,
        },
      };
    }),
    edges: edges.map(e => ({
      ...e,
      type: "routed",
      data: { path: paths.get(e.id)! },
    })),
  };
}
