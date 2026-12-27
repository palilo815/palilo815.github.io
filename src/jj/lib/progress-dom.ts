// 정적 HTML(.astro)에 진행 상황을 채워 넣는다. data-* 속성 규칙:
//   data-count="mastered|learning|todo" data-keys="k1 k2 …"  → 개수
//   data-bar data-keys="…"                            → 진행 막대 (첫 번째 i: 완료, 두 번째 i: 진행 중 — 생략 가능)
//   data-tape="<key>"                                  → 테이프 (자식 i 2개)
//   data-status-label="<key>"                          → "안 함/진행 중/완료"
//   data-percent data-keys="…"                         → 완료 비율 "42%"
import { $progress, STATUS_LABEL, type Status } from "./stores";

const TAPE: Record<Status, string> = {
  0: "tape-unknown",
  1: "tape-learning",
  2: "tape-mastered",
};
const WANT: Record<string, Status> = { todo: 0, learning: 1, mastered: 2 };
const keysOf = (el: Element) =>
  (el.getAttribute("data-keys") ?? "").split(" ").filter(Boolean);

export function bindProgress(root: ParentNode = document) {
  return $progress.subscribe(({ status }) => {
    const st = (k: string) => status[k] ?? 0;

    root.querySelectorAll<HTMLElement>("[data-count]").forEach(el => {
      const keys = keysOf(el);
      const want = WANT[el.dataset.count!] ?? 2;
      const n = keys.filter(k => st(k) === want).length;
      el.textContent = String(n);
      if (want === 2)
        el.closest("[data-full-when-done]")?.classList.toggle(
          "full",
          keys.length > 0 && n === keys.length
        );
      if (el.dataset.count === "learning")
        el.closest("[data-hide-zero]")?.toggleAttribute("hidden", n === 0);
    });

    root.querySelectorAll<HTMLElement>("[data-bar]").forEach(el => {
      const keys = keysOf(el);
      const total = Math.max(keys.length, 1);
      const [m, l] = [...el.querySelectorAll<HTMLElement>("i")] as [
        HTMLElement,
        HTMLElement?,
      ];
      const done = (keys.filter(k => st(k) === 2).length / total) * 100;
      m.style.width = `${done}%`;
      if (el.hasAttribute("aria-valuenow"))
        el.setAttribute("aria-valuenow", String(Math.round(done)));
      if (l)
        l.style.width = `${(keys.filter(k => st(k) === 1).length / total) * 100}%`;
    });

    root.querySelectorAll<HTMLElement>("[data-tape]").forEach(el => {
      const s = st(el.dataset.tape!);
      const [a, b] = el.querySelectorAll("i");
      a.className = TAPE[s];
      b.className = s === 2 ? TAPE[2] : TAPE[0];
    });

    root.querySelectorAll<HTMLElement>("[data-percent]").forEach(el => {
      const keys = keysOf(el);
      const done = keys.filter(k => st(k) === 2).length;
      el.textContent = `${keys.length ? Math.round((done / keys.length) * 100) : 0}%`;
    });

    root.querySelectorAll<HTMLElement>("[data-status-label]").forEach(el => {
      el.textContent = STATUS_LABEL[st(el.dataset.statusLabel!)];
    });
  });
}
