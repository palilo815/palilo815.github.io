import dagre from "@dagrejs/dagre";
import { MarkerType, Position, type Edge, type Node } from "@xyflow/react";
import type { Course } from "./types";
import { stepsOf } from "./course";

export type FlowNodeData = {
  label: string;
  num?: number;
  stepId?: string;
  dim?: boolean;
  focus?: boolean;
  /** ref 노드: 되돌아가는 대상 노드 id */
  refTo?: string;
  /** link 노드: 이동할 주소와 코스 제목 */
  href?: string;
  toTitle?: string;
};

export type FlowNode = Node<
  FlowNodeData,
  "state" | "step" | "link" | "condition" | "ref"
>;

const SIZE = {
  state: { w: 210, h: 52 },
  step: { w: 210, h: 56 },
  link: { w: 210, h: 52 },
  condition: { w: 176, h: 40 },
  ref: { w: 150, h: 32 },
};

/** 순환을 만드는 연결(뒤로 돌아가는 화살표)의 flow 인덱스를 찾는다 */
function findBackLinks(c: Course): Set<number> {
  const out = new Map<string, { to: string; i: number }[]>();
  c.flow.forEach(([from, to], i) =>
    out.set(from, [...(out.get(from) ?? []), { to, i }])
  );
  const back = new Set<number>();
  const state = new Map<string, 1 | 2>(); // 1 = 방문 중, 2 = 완료
  const visit = (id: string) => {
    state.set(id, 1);
    for (const { to, i } of out.get(id) ?? []) {
      const st = state.get(to);
      if (st === 1) back.add(i);
      else if (!st) visit(to);
    }
    state.set(id, 2);
  };
  for (const [from] of c.flow) if (!state.has(from)) visit(from);
  return back;
}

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
    },
  }));

  const edges: Edge[] = [];
  const condIds = new Map<string, string>();
  const marker = { type: MarkerType.ArrowClosed, width: 16, height: 16 };
  const back = findBackLinks(c);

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

/** dagre 자동 배치 (위 → 아래). measured 크기가 있으면 그것을 쓴다. */
export function layout(nodes: FlowNode[], edges: Edge[]): FlowNode[] {
  const g = new dagre.graphlib.Graph();
  g.setGraph({
    rankdir: "TB",
    nodesep: 28,
    ranksep: 44,
    marginx: 20,
    marginy: 20,
  });
  g.setDefaultEdgeLabel(() => ({}));
  for (const n of nodes) {
    const s = SIZE[n.type ?? "step"];
    g.setNode(n.id, {
      width: n.measured?.width ?? s.w,
      height: n.measured?.height ?? s.h,
    });
  }
  for (const e of edges) g.setEdge(e.source, e.target);
  dagre.layout(g);

  return nodes.map(n => {
    const p = g.node(n.id);
    const w = n.measured?.width ?? SIZE[n.type ?? "step"].w;
    const hh = n.measured?.height ?? SIZE[n.type ?? "step"].h;
    return {
      ...n,
      targetPosition: Position.Top,
      sourcePosition: Position.Bottom,
      position: { x: p.x - w / 2, y: p.y - hh / 2 },
    };
  });
}
