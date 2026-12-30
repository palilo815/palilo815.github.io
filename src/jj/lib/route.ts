// 화살표 경로 계산. 선을 하나씩 따로 그리면 서로 겹치므로, 전체를 보고 한꺼번에 정한다.
//  - 가로선은 노드 줄과 줄 사이의 빈 곳에만 두고, 갈라지거나 합쳐지는 선끼리만 한 가로선을 같이 쓴다.
//  - 상관없는 선은 높이(레인)를 나누고, 레인이 많으면 줄 사이를 그만큼 벌린다.
//  - 어쩔 수 없이 교차하면 가로선이 반원으로 뛰어넘는다.

export type Box = { id: string; x: number; y: number; w: number; h: number };
export type RouteEdge = {
  id: string;
  source: string;
  target: string;
  /** 조건으로 가는 점선 */
  dashed: boolean;
  /** dagre가 정한 경유점 — 중간 줄을 노드 사이로 지나갈 x를 얻는다 */
  points: { x: number; y: number }[];
};

const GAP = 44; // 줄 사이 최소 간격
const LANE = 14; // 레인 사이 간격
const ARROW = 10; // 화살촉 자리
const PORT = 24; // 실선과 점선이 나가는 자리를 벌리는 거리. 이보다 작은 꺾임은 곧게 편다
const RADIUS = 8;
const HOP = 5;
const EPS = 0.5;

/** 같은 가로선을 쓰는 선 묶음 */
type Net = { tops: number[]; bottoms: number[]; lo: number; hi: number };
type Leg = { gap: number; net: string; from: number; to: number };

/** 꺾은선 points에서 높이 y일 때의 x */
function xAt(points: RouteEdge["points"], y: number): number {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    if (y <= b.y)
      return b.y === a.y ? b.x : a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
  }
  return points[points.length - 1].x;
}

/** xs 가운데 to에 가장 가까운 값 */
const nearest = (xs: number[], to: number): number | undefined =>
  [...xs].sort((a, b) => Math.abs(a - to) - Math.abs(b - to))[0];

const inside = (x: number, n: Net) => x > n.lo + EPS && x < n.hi - EPS;

/** a가 b보다 위에 있을 때의 나쁨: 세로선이 포개지면 크게, 교차하면 1씩 */
function costAbove(a: Net, b: Net): number {
  let cost = 0;
  for (const x of a.bottoms) {
    if (inside(x, b)) cost += 1;
    if (b.tops.some(t => Math.abs(t - x) < HOP)) cost += 100;
  }
  for (const x of b.tops) if (inside(x, a)) cost += 1;
  return cost;
}

/** 위에서 아래 순서 정하기: 이웃끼리 바꿔서 나아지는 동안 반복 */
function orderNets(nets: Net[]): Net[] {
  const order = [...nets].sort((a, b) => a.lo - b.lo);
  const total = (o: Net[]) =>
    o.reduce(
      (sum, a, i) =>
        sum + o.slice(i + 1).reduce((s, b) => s + costAbove(a, b), 0),
      0
    );
  let best = total(order);
  for (let improved = true; improved;) {
    improved = false;
    for (let from = 0; from < order.length; from++)
      for (let to = 0; to < order.length; to++) {
        const next = [...order];
        next.splice(to, 0, ...next.splice(from, 1));
        const cost = total(next);
        if (cost < best) {
          order.splice(0, order.length, ...next);
          best = cost;
          improved = true;
        }
      }
  }
  return order;
}

/** 노드의 새 y(가운데)와 화살표의 SVG 경로를 돌려준다. x는 바꾸지 않는다. */
export function route(
  boxes: Box[],
  edges: RouteEdge[]
): { y: Map<string, number>; paths: Map<string, string> } {
  // ── 줄: dagre는 같은 줄의 노드를 같은 y에 둔다 ──
  const rowYs = [...new Set(boxes.map(b => Math.round(b.y)))].sort(
    (a, b) => a - b
  );
  const rowOf = new Map(boxes.map(b => [b.id, rowYs.indexOf(Math.round(b.y))]));
  const byId = new Map(boxes.map(b => [b.id, b]));
  const rowH = rowYs.map((_, r) =>
    Math.max(...boxes.filter(b => rowOf.get(b.id) === r).map(b => b.h))
  );

  // ── 각 선이 줄마다 지나는 x ──
  const throughOf = (e: RouteEdge) => {
    const [r0, r1] = [rowOf.get(e.source)!, rowOf.get(e.target)!];
    const xs = [byId.get(e.source)!.x];
    for (let r = r0 + 1; r < r1; r++) xs.push(xAt(e.points, rowYs[r]));
    xs.push(byId.get(e.target)!.x);
    return xs;
  };
  const xsOf = new Map(edges.map(e => [e.id, throughOf(e)]));

  // 같은 곳으로 가는 실선은 일찍 합친다: 중간 줄을 지날 때 도착 노드에 가장 가까운 통로 하나만 쓴다
  for (const t of boxes) {
    const into = edges.filter(e => e.target === t.id && !e.dashed);
    const last = rowOf.get(t.id)!;
    for (let r = 0; r < last; r++) {
      const passing = into.filter(e => rowOf.get(e.source)! < r);
      const at = (e: RouteEdge) => r - rowOf.get(e.source)!;
      const lanes = passing.map(e => xsOf.get(e.id)![at(e)]);
      const x = nearest(lanes, t.x);
      for (const e of passing) xsOf.get(e.id)![at(e)] = x!;
    }
  }

  // 나가는 자리: 거의 바로 아래로 간다면 살짝 옮겨 곧게 펴고, 실선과 점선은 서로 벌린다
  for (const b of boxes) {
    const out = edges.filter(e => e.source === b.id);
    const place = (dashed: boolean) => {
      const es = out.filter(e => e.dashed === dashed);
      const next = es.map(e => xsOf.get(e.id)![1]);
      const x = nearest(next, b.x);
      const straight = x !== undefined && Math.abs(x - b.x) < PORT;
      const mean = next.reduce((sum, v) => sum + v, 0) / next.length;
      return { es, straight, mean, x: straight ? x : b.x };
    };
    const [solid, dashed] = [place(false), place(true)];
    if (
      solid.es.length &&
      dashed.es.length &&
      Math.abs(solid.x - dashed.x) < PORT
    ) {
      const [keep, move] = solid.straight ? [solid, dashed] : [dashed, solid];
      const side = move.mean - keep.x || keep.x - keep.mean || 1;
      move.x = keep.x + PORT * Math.sign(side);
    }
    for (const { es, x } of [solid, dashed])
      for (const e of es) xsOf.get(e.id)![0] = x;
  }

  // 들어오는 자리도 거의 바로 위에서 온다면 곧게 편다
  for (const t of boxes) {
    const into = edges
      .filter(e => e.target === t.id && !e.dashed)
      .map(e => xsOf.get(e.id)!);
    const x = nearest(
      into.map(xs => xs[xs.length - 2]),
      t.x
    );
    if (x !== undefined && Math.abs(x - t.x) < PORT)
      for (const xs of into) xs[xs.length - 1] = x;
  }

  // ── 줄 사이마다 가로선 묶기 ──
  const nets = rowYs.map(() => new Map<string, Net>());
  const legsOf = new Map<string, Leg[]>();
  for (const e of edges) {
    const xs = xsOf.get(e.id)!;
    const r0 = rowOf.get(e.source)!;
    legsOf.set(
      e.id,
      xs.slice(1).map((to, k) => {
        const from = xs[k];
        const gap = r0 + k;
        const net =
          e.dashed && k === 0
            ? `from ${e.source}`
            : !e.dashed
              ? `to ${e.target}`
              : `edge ${e.id}`;
        const n = nets[gap].get(net) ?? {
          tops: [],
          bottoms: [],
          lo: Infinity,
          hi: -Infinity,
        };
        n.tops.push(from);
        n.bottoms.push(to);
        n.lo = Math.min(n.lo, from, to);
        n.hi = Math.max(n.hi, from, to);
        nets[gap].set(net, n);
        return { gap, net, from, to };
      })
    );
  }

  // ── 레인 배정과 새 y ──
  const y = new Map<string, number>();
  const laneY = new Map<Net, number>();
  let top = 0;
  rowYs.forEach((_, r) => {
    for (const b of boxes)
      if (rowOf.get(b.id) === r) y.set(b.id, top + rowH[r] / 2);
    top += rowH[r];

    const lanes = new Map<Net, number>();
    const bent = [...nets[r].values()].filter(n => n.hi - n.lo > EPS);
    for (const n of orderNets(bent)) {
      const above = [...lanes].filter(
        ([m]) => m.lo < n.hi + RADIUS && n.lo < m.hi + RADIUS
      );
      lanes.set(n, Math.max(-1, ...above.map(([, l]) => l)) + 1);
    }
    const count = Math.max(0, ...lanes.values()) + 1;
    const gap = Math.max(GAP, LANE * (count + 1) + ARROW);
    for (const [n, l] of lanes)
      laneY.set(n, top + ((gap - ARROW) * (l + 1)) / (count + 1));
    top += gap;
  });

  // ── 경로 그리기 ──
  /** 다른 묶음의 세로선이 가로선을 가로지르는 x */
  const crossingsOf = (gap: number, net: Net) => {
    const at = laneY.get(net)!;
    return [...nets[gap].values()]
      .filter(n => n !== net)
      .flatMap(n => {
        const lane = laneY.get(n);
        if (lane === undefined) return n.tops; // 곧은 세로선
        return lane > at ? n.tops : n.bottoms;
      });
  };

  const paths = new Map<string, string>();
  for (const e of edges) {
    const s = byId.get(e.source)!;
    const t = byId.get(e.target)!;
    const legs = legsOf.get(e.id)!;
    const endY = y.get(t.id)! - t.h / 2 - 2;
    let d = `M${legs[0].from},${y.get(s.id)! + s.h / 2}`;
    legs.forEach(leg => {
      const width = Math.abs(leg.to - leg.from);
      if (width <= EPS) return;
      const net = nets[leg.gap].get(leg.net)!;
      const at = laneY.get(net)!;
      const dir = Math.sign(leg.to - leg.from);
      const r = Math.min(RADIUS, width / 2);
      d += `L${leg.from},${at - r}Q${leg.from},${at} ${leg.from + dir * r},${at}`;
      let last = leg.from + dir * r;
      const hops = crossingsOf(leg.gap, net)
        .filter(x => (x - leg.from) * dir > 0 && (leg.to - x) * dir > r + HOP)
        .sort((a, b) => (a - b) * dir);
      for (const x of hops) {
        if ((x - last) * dir < HOP) continue; // 모서리나 앞의 반원과 붙어 있다
        d += `L${x - dir * HOP},${at}A${HOP},${HOP} 0 0 ${dir > 0 ? 1 : 0} ${x + dir * HOP},${at}`;
        last = x + dir * HOP;
      }
      d += `L${leg.to - dir * r},${at}Q${leg.to},${at} ${leg.to},${at + r}`;
    });
    paths.set(e.id, `${d}L${legs[legs.length - 1].to},${endY}`);
  }
  return { y, paths };
}
