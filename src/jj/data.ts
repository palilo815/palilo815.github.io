import type { Edge, Node } from "@xyflow/react";

export const kinds = ["상태", "상대의 대응", "서브미션", "나의 대처"] as const;
export type Technique = Node<
  { title: string; kind: number; note: string },
  "technique"
>;
export type Chart = {
  id: string;
  title: string;
  nodes: Technique[];
  edges: Edge[];
};
export const storageKey = "matflow.v2";

export function technique(
  title: string,
  kind: number,
  x: number,
  y: number,
  note = ""
): Technique {
  return {
    id: crypto.randomUUID(),
    type: "technique",
    position: { x, y },
    data: { title, kind, note },
  };
}

export function isTree({ nodes, edges }: Chart) {
  if (
    !nodes.length ||
    nodes[0].data.kind !== 0 ||
    edges.length !== nodes.length - 1
  )
    return false;
  const children = new Map<string, string[]>();
  for (const { source, target } of edges) {
    const group = children.get(source) ?? [];
    group.push(target);
    children.set(source, group);
  }
  const seen = new Set<string>();
  const stack = [nodes[0].id];
  while (stack.length) {
    const key = stack.pop()!;
    if (seen.has(key)) return false;
    seen.add(key);
    stack.push(...(children.get(key) ?? []));
  }
  return nodes.every(
    ({ id, data }, i) =>
      seen.has(id) &&
      (i === 0 || (children.has(id) ? [1, 3] : [0, 2]).includes(data.kind))
  );
}

// Remove the selected subtree and any intermediate steps left without a result.
export function prune(chart: Chart, key: string) {
  const removed = new Set([key]);
  let parent = chart.edges.find(e => e.target === key)?.source;
  while (
    parent &&
    parent !== chart.nodes[0].id &&
    !chart.edges.some(e => e.source === parent && !removed.has(e.target))
  ) {
    removed.add(parent);
    parent = chart.edges.find(e => e.target === parent)?.source;
  }
  for (const id of removed) {
    for (const edge of chart.edges)
      if (edge.source === id) removed.add(edge.target);
  }
  return {
    nodes: chart.nodes.filter(n => !removed.has(n.id)),
    edges: chart.edges.filter(e => !removed.has(e.target)),
  };
}

// Only accept the persisted fields used by the editor.
export function readCharts(raw: string): Chart[] {
  const input = JSON.parse(raw);
  const ids = new Set<string>();
  function id(value: string) {
    if (typeof value !== "string" || !/^[\w-]+$/.test(value) || ids.has(value))
      throw Error();
    ids.add(value);
    return value;
  }
  function title(value: string) {
    if (typeof value !== "string" || !value.trim()) throw Error();
    return value;
  }
  if (!Array.isArray(input) || !input.length) throw Error();
  return input.map((chart: Chart) => {
    const nodes = chart.nodes.map(({ id: key, position: { x, y }, data }) => {
      if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        !Number.isInteger(data.kind) ||
        !kinds[data.kind] ||
        typeof data.note !== "string"
      )
        throw Error();
      return {
        ...technique(title(data.title), data.kind, x, y, data.note),
        id: id(key),
      };
    });
    const keys = new Set(nodes.map(n => n.id));
    const edges = chart.edges.map(({ id: key, source, target }) => {
      if (!keys.has(source) || !keys.has(target)) throw Error();
      return { id: id(key), source, target };
    });
    const result = {
      id: id(chart.id),
      title: title(chart.title),
      nodes,
      edges,
    };
    if (!isTree(result)) throw Error();
    return result;
  });
}
