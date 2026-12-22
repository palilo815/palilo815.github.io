import type { Edge, Node } from "@xyflow/react";

export const kinds = ["포지션", "전환", "서브미션", "이스케이프"] as const;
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
export const storageKey = "matflow.v1";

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

function example(
  title: string,
  rows: [string, number, number, number, number?, string?][]
): Chart {
  const nodes = rows.map(([name, kind, column, row, , note]) =>
    technique(name, kind, column * 294, row * 146, note)
  );
  const edges: Edge[] = [];
  rows.forEach((row, i) => {
    const parent = row[4];
    if (parent !== undefined)
      edges.push({
        id: crypto.randomUUID(),
        source: nodes[parent].id,
        target: nodes[i].id,
      });
  });
  return { id: crypto.randomUUID(), title, nodes, edges };
}

export function examples() {
  return [
    example("클로즈드 가드", [
      [
        "클로즈드 가드",
        0,
        0,
        1.5,
        undefined,
        "상대의 자세와 그립에 따라 다음 전개를 선택한다.",
      ],
      ["암 드래그", 1, 1, 0.5, 0, "상대 팔이 중앙선을 넘는 순간을 체크."],
      ["힙 범프 스윕", 1, 1, 2, 0],
      ["트라이앵글 초크", 2, 1, 3, 0],
      ["백 컨트롤", 0, 2, 0, 1],
      ["암바", 2, 2, 1, 1],
      ["마운트", 0, 2, 2, 2],
      ["기무라", 2, 2, 3, 2],
    ]),
    example("하프 가드", [
      ["하프 가드", 0, 0, 0.5],
      ["언더훅", 1, 1, 0.5, 0],
      ["백 테이크", 1, 2, 0, 1],
      ["니 탭 스윕", 1, 2, 1, 1],
    ]),
    example("가드 패스", [
      ["오픈 가드", 0, 0, 0.5],
      ["니 컷 패스", 1, 1, 0, 0],
      ["토레안도 패스", 1, 1, 1, 0],
      ["사이드 컨트롤", 0, 2, 0, 1],
    ]),
    example("마운트", [
      ["마운트", 0, 0, 0.5],
      ["하이 마운트", 0, 1, 0, 0],
      ["암 트라이앵글", 2, 1, 1, 0],
      ["암바", 2, 2, 0, 1],
    ]),
    example("사이드 탈출", [
      ["사이드 바텀", 0, 0, 0],
      ["힙 이스케이프", 3, 1, 0, 0],
      ["가드 리커버리", 1, 2, 0, 1],
    ]),
  ];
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
    return { id: id(chart.id), title: title(chart.title), nodes, edges };
  });
}
