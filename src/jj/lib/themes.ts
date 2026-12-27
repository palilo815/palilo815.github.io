// 테마 목록. 색상 값은 src/styles/themes.css 에 있다 (id = [data-theme='…']).
// 새 테마를 넣으려면 여기 한 줄 + themes.css 에 블록 하나를 추가하면 된다.
export type ThemeMode = "light" | "dark";
export interface Theme {
  id: string;
  name: string;
  mode: ThemeMode;
}

export const THEMES: Theme[] = [
  { id: "light", name: "기본 라이트", mode: "light" },
  { id: "github-light", name: "GitHub Light", mode: "light" },
  { id: "solarized-light", name: "Solarized Light", mode: "light" },
  { id: "catppuccin-latte", name: "Catppuccin Latte", mode: "light" },
  { id: "gruvbox-light", name: "Gruvbox Light", mode: "light" },
  { id: "dark", name: "기본 다크", mode: "dark" },
  { id: "github-dark", name: "GitHub Dark", mode: "dark" },
  { id: "dracula", name: "Dracula", mode: "dark" },
  { id: "nord", name: "Nord", mode: "dark" },
  { id: "one-dark", name: "One Dark", mode: "dark" },
  { id: "tokyo-night", name: "Tokyo Night", mode: "dark" },
  { id: "catppuccin-mocha", name: "Catppuccin Mocha", mode: "dark" },
  { id: "gruvbox-dark", name: "Gruvbox Dark", mode: "dark" },
  { id: "solarized-dark", name: "Solarized Dark", mode: "dark" },
];

/** 저장값: 'system'(OS 라이트/다크 따라감) 또는 테마 id */
export const THEME_KEY = "jj-theme";
export const SYSTEM = "system";
