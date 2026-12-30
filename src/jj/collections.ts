import { defineCollection } from "astro:content";
import { file, glob } from "astro/loaders";
import { z } from "astro/zod";
import { checkFlow } from "./lib/flow-rules";

/** 분야: 코스 여러 개를 묶는다 */
const topics = defineCollection({
  loader: file("src/jj/content/topics.yaml"),
  schema: z.object({
    title: z.string(),
    /** 이 분야의 모든 코스에 쓰는 색 */
    color: z.enum(["gray", "blue", "purple", "green", "orange", "red"]),
    summary: z.string().optional(),
    order: z.number().default(0),
  }),
});

const node = z.object({
  /** state = 상황/상태, step = 할 일(클릭하면 상세), link = 다른 코스로 가는 링크. 생략하면 step */
  type: z.enum(["state", "step", "link"]).default("step"),
  /** link는 생략하면 대상 할 일/코스 제목 */
  label: z.string().optional(),
  /** link 전용: "코스" 또는 "코스/할일id" */
  to: z.string().optional(),
  desc: z.string().optional(),
  /** 터미널 명령어 — 상세 패널에서 복사 버튼과 함께 표시 */
  commands: z.array(z.string()).optional(),
  /** 체크리스트 */
  points: z.array(z.string()).optional(),
  /** 주의할 점 */
  warnings: z.array(z.string()).optional(),
  links: z.array(z.object({ label: z.string(), url: z.url() })).optional(),
  video: z.url().optional(),
});

/** 코스 = 플로우차트 하나 */
const courses = defineCollection({
  // src/jj/content/courses/<코스 id>.yaml
  loader: glob({
    pattern: "*.{yaml,yml}",
    base: "./src/jj/content/courses",
    generateId: ({ entry }) => entry.replace(/\.ya?ml$/, ""),
  }),
  schema: ({ image }) =>
    z
      .object({
        /** topics.yaml의 분야 id */
        topic: z.string(),
        title: z.string(),
        /** 홈 카드 오른쪽의 정사각형 그림. YAML 파일 기준 상대 경로 (svg, png, jpg, webp) */
        image: image().optional(),
        summary: z.string().optional(),
        /** 같은 분야 안에서의 순서 */
        order: z.number().default(0),
        // nodes가 없거나 비어 있으면 TBD(준비 중) 코스
        nodes: z
          .record(z.string(), node)
          .nullish()
          .transform(v => v ?? {}),
        flow: z
          .array(
            z.union([
              z.tuple([z.string(), z.string()]),
              z.tuple([z.string(), z.string(), z.string()]),
            ])
          )
          .nullish()
          .transform(v => v ?? []),
      })
      .superRefine((c, ctx) => {
        for (const [id, n] of Object.entries(c.nodes)) {
          if (n.type === "link" && !n.to)
            ctx.addIssue({
              code: "custom",
              path: ["nodes", id, "to"],
              message: "link 노드에는 to가 필요해요",
            });
          if (n.type !== "link" && !n.label)
            ctx.addIssue({
              code: "custom",
              path: ["nodes", id, "label"],
              message: "label이 필요해요",
            });
        }
        // flow에 오타난 노드 id가 있으면 빌드 단계에서 바로 알려준다
        c.flow.forEach(([from, to], i) => {
          for (const id of [from, to]) {
            if (!c.nodes[id])
              ctx.addIssue({
                code: "custom",
                path: ["flow", i],
                message: `nodes에 없는 id: "${id}"`,
              });
          }
        });
        // 플로우차트 규칙 (TBD 코스와, 위에서 이미 오류가 난 코스는 건너뛴다)
        if (ctx.issues.length || !Object.keys(c.nodes).length) return;
        for (const { path, message } of checkFlow(c.nodes, c.flow))
          ctx.addIssue({
            code: "custom",
            path,
            message: `${message} — 규칙: src/jj/FLOWCHART.md`,
          });
      }),
});

export const jjCollections = { jjTopics: topics, jjCourses: courses };
