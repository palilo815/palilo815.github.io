// 플로우차트 규칙 검사. 규칙의 설명과 이유는 src/jj/FLOWCHART.md 에 있다 (고칠 때 둘을 같이 고친다).
import type { FlowLink, NodeDef } from "./types";

type RuleNode = Partial<NodeDef> & Pick<NodeDef, "type">;
type Issue = { path: (string | number)[]; message: string };

export const LIMITS = {
  state: [2, 4],
  step: [5, 10],
  link: [1, 8],
  /** 노드 하나에서 나가는 화살표 */
  out: 8,
  /** 글자 수 */
  label: 20,
  when: 25,
} as const;

/** 순환을 만드는 연결(뒤로 돌아가는 화살표)의 flow 인덱스를 찾는다 */
export function findBackLinks(flow: FlowLink[]): Set<number> {
  const out = new Map<string, { to: string; i: number }[]>();
  flow.forEach(([from, to], i) =>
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
  for (const [from] of flow) if (!state.has(from)) visit(from);
  return back;
}

/** starts에서 edges를 따라 닿을 수 있는 노드 */
function reach(starts: string[], edges: [from: string, to: string][]) {
  const seen = new Set(starts);
  // Set은 도는 중에 추가한 값도 이어서 돈다
  for (const id of seen)
    for (const [from, to] of edges) if (from === id) seen.add(to);
  return seen;
}

/** 규칙에 어긋난 곳을 모두 찾는다. flow의 id는 모두 nodes에 있어야 한다. */
export function checkFlow(
  nodes: Record<string, RuleNode>,
  flow: FlowLink[]
): Issue[] {
  const issues: Issue[] = [];
  const nodeIssue = (id: string, message: string) =>
    issues.push({ path: ["nodes", id], message: `"${id}": ${message}` });
  const flowIssue = (i: number, message: string) =>
    issues.push({
      path: ["flow", i],
      message: `[${flow[i].join(", ")}]: ${message}`,
    });

  const ids = Object.keys(nodes);
  const outOf = (id: string) => flow.filter(([from]) => from === id);
  const intoOf = (id: string) => flow.filter(([, to]) => to === id);

  // ── 노드 ──
  for (const type of ["state", "step", "link"] as const) {
    const [min, max] = LIMITS[type];
    const n = ids.filter(id => nodes[id].type === type).length;
    if (n < min || n > max)
      issues.push({
        path: ["nodes"],
        message: `${type} 노드는 ${min}~${max}개여야 해요 (지금 ${n}개)`,
      });
  }

  const linkTargets = new Set<string>();
  for (const id of ids) {
    const n = nodes[id];
    if (!/^[a-z][a-z0-9_]*$/.test(id))
      nodeIssue(id, "id는 영어 소문자로 시작하고 소문자·숫자·_만 써요");
    if ((n.type === "link") !== id.startsWith("to_"))
      nodeIssue(id, "id의 to_ 접두사는 link 노드에만, 그리고 꼭 붙여요");
    if (n.label && [...n.label].length > LIMITS.label)
      nodeIssue(id, `label은 ${LIMITS.label}자까지예요`);

    if (n.type === "step") {
      if (!n.commands?.length && !n.points?.length)
        nodeIssue(id, "step에는 commands나 points가 하나는 있어야 해요");
    } else if (
      n.desc ||
      n.commands ||
      n.points ||
      n.warnings ||
      n.links ||
      n.video
    ) {
      nodeIssue(
        id,
        `${n.type}에는 상세 내용을 적을 수 없어요 (화면에 안 나와요)`
      );
    }

    if (n.type === "link") {
      if (outOf(id).length)
        nodeIssue(id, "link에서 나가는 화살표는 없어야 해요");
      if (intoOf(id).length !== 1)
        nodeIssue(id, "link로 들어오는 화살표는 정확히 하나여야 해요");
      if (n.to && linkTargets.has(n.to))
        nodeIssue(id, `to "${n.to}"로 가는 link가 이미 있어요`);
      if (n.to) linkTargets.add(n.to);
    }
  }

  // ── 시작과 끝 ──
  const start = ids[0];
  if (nodes[start].type !== "state")
    nodeIssue(start, "첫 노드는 시작 상황을 나타내는 state여야 해요");
  if (intoOf(start).length)
    nodeIssue(start, "시작 노드로 들어오는 화살표는 없어야 해요");
  const edges = flow.map(([a, b]): [string, string] => [a, b]);
  const fromStart = reach([start], edges);
  const toLink = reach(
    ids.filter(id => nodes[id].type === "link"),
    edges.map(([a, b]) => [b, a])
  );
  for (const id of ids) {
    if (!fromStart.has(id)) nodeIssue(id, "시작 노드에서 이어지는 길이 없어요");
    if (!toLink.has(id))
      nodeIssue(id, "link까지 이어지는 길이 없어요 (모든 길은 link로 끝나요)");
  }

  // ── 화살표 ──
  const back = findBackLinks(flow);
  const pairs = new Set<string>();
  const conditions = new Set<string>();
  flow.forEach(([from, to, when], i) => {
    const siblings = outOf(from).length;
    const pair = `${from}\n${to}`;
    if (pairs.has(pair))
      flowIssue(i, "같은 두 노드를 잇는 화살표가 이미 있어요. 조건을 합치세요");
    pairs.add(pair);

    if (when !== undefined) {
      const condition = `${from}\n${when}`;
      if (!when.trim()) flowIssue(i, "조건이 비어 있어요");
      if ([...when].length > LIMITS.when)
        flowIssue(i, `조건은 ${LIMITS.when}자까지예요`);
      if (conditions.has(condition))
        flowIssue(i, "한 노드에서 같은 조건이 두 번 갈라져요");
      conditions.add(condition);
    } else if (siblings > 1) {
      if (nodes[from].type === "state")
        flowIssue(i, "state에서 여러 갈래로 나가면 모두 조건이 있어야 해요");
      if (nodes[to].type === "link")
        flowIssue(i, "다른 갈래가 있으면 link로 가는 화살표에 조건이 필요해요");
    }

    if (nodes[from].type === "state" && nodes[to].type === "state")
      flowIssue(i, "state끼리 바로 이을 수 없어요. 사이에 step을 두세요");
    if (back.has(i)) {
      if (from === to) flowIssue(i, "자기 자신으로 돌아갈 수 없어요");
      if (nodes[to].type !== "step")
        flowIssue(i, "되돌아가는 화살표는 다시 확인할 step으로 가야 해요");
      if (when !== undefined)
        flowIssue(i, "되돌아가는 화살표에는 조건을 붙이지 않아요");
    }
  });
  for (const id of ids) {
    const out = outOf(id);
    if (out.length > LIMITS.out)
      nodeIssue(id, `나가는 화살표는 ${LIMITS.out}개까지예요`);
    if (out.filter(([, , when]) => when === undefined).length > 1)
      nodeIssue(id, "조건 없는 화살표는 노드마다 하나까지예요");
  }

  return issues;
}
