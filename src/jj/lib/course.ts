import type { Course, NodeDef } from "./types";

/** 코스 안의 할 일(step) 목록 (작성 순서 = 번호) */
export const stepsOf = (c: Pick<Course, "nodes">) =>
  Object.entries(c.nodes)
    .filter(([, n]) => n.type === "step")
    .map(([id, node], i) => ({ id, num: i + 1, node: node as NodeDef }));

/** 진행 상황 저장 키: "<코스>/<step>" */
export const stepKey = (courseId: string, stepId: string) =>
  `${courseId}/${stepId}`;

export const stepKeysOf = (c: Pick<Course, "nodes" | "id">) =>
  stepsOf(c).map(t => stepKey(c.id, t.id));

/** 아직 노드가 하나도 없는 코스 */
export const isTbd = (c: Pick<Course, "nodes">) =>
  Object.keys(c.nodes).length === 0;
