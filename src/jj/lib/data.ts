// 빌드 시점에만 쓰는 데이터 로더 (.astro frontmatter 전용)
import { getCollection } from "astro:content";
import type { Course, Destination, NodeDef, Topic } from "./types";
import { url } from "./url";

/** link 노드의 to: "코스" 또는 "코스/할일id" */
const parseTo = (to: string) =>
  to.split("/") as [course: string, step?: string, ...rest: string[]];

export async function loadCourses(): Promise<Course[]> {
  const entries = await getCollection("jjCourses");
  const byId = new Map(entries.map(c => [c.id, c]));

  // 코스의 색은 분야(topics.yaml)에서 가져온다
  const topics = new Map(
    (await getCollection("jjTopics")).map(t => [t.id, t.data])
  );
  const colorOf = (c: (typeof entries)[number]) => {
    const topic = topics.get(c.data.topic);
    if (!topic)
      throw new Error(
        `코스 "${c.id}": topic "${c.data.topic}" — 그런 분야가 없어요. src/jj/content/topics.yaml에 등록하세요.`
      );
    return topic.color;
  };

  // link 노드: 대상 코스(와 할 일)가 실제로 있는지 확인하고 주소·제목을 채운다
  const resolveNode = (
    courseId: string,
    id: string,
    n: (typeof entries)[number]["data"]["nodes"][string]
  ): NodeDef => {
    if (n.type !== "link") return { ...n, label: n.label! };
    const [course, step, ...rest] = parseTo(n.to!);
    const target = byId.get(course);
    const where = `코스 "${courseId}"의 노드 "${id}": to "${n.to}"`;
    if (!target || rest.length)
      throw new Error(
        `${where} — 그런 코스가 없어요. "코스" 또는 "코스/할일id" 형식으로 적어 주세요.`
      );
    if (course === courseId)
      throw new Error(
        `${where} — 자기 코스로는 link를 만들 수 없어요. 화살표로 이으세요.`
      );
    if (step !== undefined && target.data.nodes[step]?.type !== "step") {
      throw new Error(
        `${where} — 코스 "${course}"에 할 일 "${step}"이 없어요.`
      );
    }
    const toStep = step ? target.data.nodes[step] : undefined;
    return {
      ...n,
      label: n.label ?? toStep?.label ?? target.data.title,
      href: url(course) + (step ? `?t=${step}` : ""),
      toTitle: target.data.title,
      toColor: colorOf(target),
      toSummary: target.data.summary,
      toStep: toStep && { label: toStep.label!, desc: toStep.desc },
    };
  };

  // link 노드를 목적지 코스별로 센다 (같은 코스의 다른 할 일로 가는 것도 한 코스로 묶음)
  const destinationsOf = (
    nodes: (typeof entries)[number]["data"]["nodes"]
  ): Destination[] => {
    const counts = new Map<string, number>();
    for (const n of Object.values(nodes)) {
      if (n.type !== "link") continue;
      const [course] = parseTo(n.to!);
      counts.set(course, (counts.get(course) ?? 0) + 1);
    }
    return [...counts]
      .map(([id, count]) => ({
        id,
        title: byId.get(id)!.data.title,
        color: colorOf(byId.get(id)!),
        count,
      }))
      .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
  };

  return entries
    .map(c => ({
      id: c.id,
      ...c.data,
      color: colorOf(c),
      image: c.data.image?.src,
      nodes: Object.fromEntries(
        Object.entries(c.data.nodes).map(([id, n]) => [
          id,
          resolveNode(c.id, id, n),
        ])
      ),
      destinations: destinationsOf(c.data.nodes),
    }))
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

/** 분야별로 묶은 코스. 코스가 없는 분야는 뺀다. */
export async function loadTopics(): Promise<Topic[]> {
  const entries = await getCollection("jjTopics");
  const courses = await loadCourses();
  return entries
    .map(t => ({
      id: t.id,
      ...t.data,
      courses: courses.filter(c => c.topic === t.id),
    }))
    .filter(t => t.courses.length > 0)
    .sort((a, b) => a.order - b.order);
}
