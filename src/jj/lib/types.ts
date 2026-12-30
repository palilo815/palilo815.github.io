// 아일랜드(React)와 .astro가 같이 쓰는 순수 타입. astro:content 를 import 하지 않는다.
export type Tone = "gray" | "blue" | "purple" | "green" | "orange" | "red";

export type NodeDef = {
  type: "state" | "step" | "link";
  label: string;
  /** link: 원본 값 ("코스[/할일]") */
  to?: string;
  /** link: 빌드 때 채움 — 이동할 주소와, 상세 패널에 보여줄 대상 코스·할 일 */
  href?: string;
  toTitle?: string;
  toColor?: Tone;
  toSummary?: string;
  toStep?: { label: string; desc?: string };
  desc?: string;
  commands?: string[];
  points?: string[];
  warnings?: string[];
  links?: { label: string; url: string }[];
  video?: string;
};

export type FlowLink = [string, string] | [string, string, string];

/** 이 코스의 link 노드들이 향하는 코스와 그 개수 */
export type Destination = {
  id: string;
  title: string;
  color: Tone;
  count: number;
};

/** 코스 = 플로우차트 하나 */
export type Course = {
  /** 파일 이름. 주소와 진행 상황 저장 키에 쓴다 */
  id: string;
  /** 분야 id */
  topic: string;
  title: string;
  /** 분야의 색 (빌드 때 채움) */
  color: Tone;
  /** 홈 카드 그림의 주소 (빌드 때 채움) */
  image?: string;
  summary?: string;
  order: number;
  nodes: Record<string, NodeDef>;
  flow: FlowLink[];
  /** 빌드 때 채움 — 개수가 많은 순 */
  destinations: Destination[];
};

/** 분야: 코스 여러 개를 묶는다 (예: Git ⊃ Git, Gerrit, GitHub) */
export type Topic = {
  id: string;
  title: string;
  /** 이 분야의 모든 코스에 쓰는 색 */
  color: Tone;
  summary?: string;
  order: number;
  courses: Course[];
};
