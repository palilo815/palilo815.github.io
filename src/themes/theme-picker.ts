// 테마 선택 메뉴(ThemePicker.astro)의 동작. 블로그와 /jj가 같이 쓴다.
import { SYSTEM, THEMES, THEME_KEY } from "./themes";

const modeOf = new Map(THEMES.map(t => [t.id, t.mode]));
const osDark = matchMedia("(prefers-color-scheme: dark)");

const find = () => {
  const picker = document.querySelector<HTMLElement>("[data-theme-picker]");
  if (!picker) return null;
  return {
    picker,
    toggle: picker.querySelector<HTMLButtonElement>(".theme-btn")!,
    menu: picker.querySelector<HTMLElement>(".theme-menu")!,
    items: [...picker.querySelectorAll<HTMLButtonElement>(".theme-item")],
  };
};

const saved = () => {
  const v = localStorage.getItem(THEME_KEY);
  return v && modeOf.has(v) ? v : SYSTEM;
};

/** 저장된 테마를 화면과 메뉴에 반영한다 */
export function applyTheme() {
  const choice = saved();
  const id = choice === SYSTEM ? (osDark.matches ? "dark" : "light") : choice;
  const root = document.documentElement;
  root.dataset.theme = id;
  root.dataset.mode = modeOf.get(id);
  root.classList.toggle("dark", modeOf.get(id) === "dark");
  for (const it of find()?.items ?? [])
    it.setAttribute("aria-checked", String(it.dataset.value === choice));
  // 안드로이드 브라우저의 주소창 색을 페이지 배경에 맞춘다
  document
    .querySelector("meta[name='theme-color']")
    ?.setAttribute("content", getComputedStyle(document.body).backgroundColor);
}

function open(show: boolean) {
  const p = find();
  if (!p) return;
  p.menu.hidden = !show;
  p.toggle.setAttribute("aria-expanded", String(show));
  if (show)
    (
      p.items.find(it => it.getAttribute("aria-checked") === "true") ??
      p.items[0]
    ).focus();
}

/** 메뉴에 동작을 붙인다. 페이지(의 메뉴)가 새로 그려질 때마다 한 번씩 부른다 */
export function bindThemePicker() {
  applyTheme();
  const p = find();
  if (!p) return;
  const { toggle, menu, items } = p;
  toggle.addEventListener("click", () => open(menu.hidden !== false));
  for (const it of items) {
    it.addEventListener("click", () => {
      const v = it.dataset.value!;
      if (v === SYSTEM) localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, v);
      applyTheme();
      open(false);
      toggle.focus();
    });
  }
  menu.addEventListener("keydown", e => {
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      items[(i + step + items.length) % items.length].focus();
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      items[e.key === "Home" ? 0 : items.length - 1].focus();
    } else if (e.key === "Escape") {
      open(false);
      toggle.focus();
    } else if (e.key === "Tab") open(false);
  });
}

osDark.addEventListener("change", applyTheme);
addEventListener("storage", e => e.key === THEME_KEY && applyTheme()); // 다른 탭에서 바꾼 경우
document.addEventListener("click", e => {
  const p = find();
  if (p && !p.menu.hidden && !p.picker.contains(e.target as Node)) open(false);
});
