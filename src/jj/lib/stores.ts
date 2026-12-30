// 아일랜드와 <script> 가 공유하는 상태 (Astro 권장: nanostores)
import { atom } from "nanostores";

/** 0 = 안 함, 1 = 진행 중, 2 = 완료 */
export type Status = 0 | 1 | 2;
export const STATUS_LABEL: Record<Status, string> = {
  0: "안 함",
  1: "진행 중",
  2: "완료",
};

type Progress = {
  status: Record<string, Status>;
  notes: Record<string, string>;
};

const KEY = "jj-progress";
const isBrowser = typeof window !== "undefined";

function load(): Progress {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "");
    return { status: s.status ?? {}, notes: s.notes ?? {} };
  } catch {
    return { status: {}, notes: {} };
  }
}

export const $progress = atom<Progress>(
  isBrowser ? load() : { status: {}, notes: {} }
);

if (isBrowser) {
  $progress.listen(p => localStorage.setItem(KEY, JSON.stringify(p)));
  // 다른 탭에서 바꾼 것도 반영
  window.addEventListener(
    "storage",
    e => e.key === KEY && $progress.set(load())
  );
}

export const setStatus = (key: string, s: Status) => {
  const p = $progress.get();
  $progress.set({ ...p, status: { ...p.status, [key]: s } });
};
export const setNote = (key: string, text: string) => {
  const p = $progress.get();
  $progress.set({ ...p, notes: { ...p.notes, [key]: text } });
};
// ── 코스 페이지 상태: URL(?t=, ?tab=)과 동기화 ──
const param = (k: string) =>
  isBrowser ? new URLSearchParams(location.search).get(k) : null;

/** 상세 패널에 열린 노드 (step 또는 link) */
export const $activeStep = atom<string | null>(param("t"));
export const $tab = atom<"flow" | "list">(
  param("tab") === "list" ? "list" : "flow"
);

function syncParam(k: string, v: string | null) {
  const u = new URL(location.href);
  v === null ? u.searchParams.delete(k) : u.searchParams.set(k, v);
  history.replaceState(null, "", u);
}
if (isBrowser) {
  $activeStep.listen(t => syncParam("t", t));
  $tab.listen(t => syncParam("tab", t === "list" ? "list" : null));
}

// ── 플로우차트 배율: 직접 바꾼 값만 기억해서 다른 코스에서도 이어 쓴다 (탭을 닫으면 잊는다) ──
const ZOOM_KEY = "jj-zoom";

/** 직접 바꾼 적이 없으면 null (화면에 맞춤) */
export function loadZoom(): number | null {
  const z = Number(sessionStorage.getItem(ZOOM_KEY));
  return z > 0 ? z : null;
}
export function saveZoom(z: number | null) {
  if (z === null) sessionStorage.removeItem(ZOOM_KEY);
  else sessionStorage.setItem(ZOOM_KEY, String(z));
}
