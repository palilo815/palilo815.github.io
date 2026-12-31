// 블로그와 /jj가 같이 쓰는 테마 목록. 색상 값은 themes.css 에 있다 (id = [data-theme='…']).
// 기본 light/dark의 색만 따로다: 블로그는 src/styles/theme.css, /jj는 src/jj/styles/global.css.
// 새 테마를 넣으려면 여기 한 줄 + themes.css 에 블록 하나를 추가하면 된다.
// 테마는 라이트·다크 짝으로만 둔다.
// 메뉴에는 적은 순서대로 나온다: 라이트·다크마다 기본이 맨 앞, 나머지는 이름 사전순.
export type ThemeMode = "light" | "dark";
export interface Theme {
  id: string;
  name: string;
  mode: ThemeMode;
}

export const THEMES: Theme[] = [
  { id: "light", name: "Default Light", mode: "light" },
  { id: "catppuccin-latte", name: "Catppuccin Latte", mode: "light" },
  { id: "github-light", name: "GitHub Light", mode: "light" },
  { id: "gruvbox-light", name: "Gruvbox Light", mode: "light" },
  { id: "solarized-light", name: "Solarized Light", mode: "light" },
  { id: "dark", name: "Default Dark", mode: "dark" },
  { id: "catppuccin-mocha", name: "Catppuccin Mocha", mode: "dark" },
  { id: "github-dark", name: "GitHub Dark", mode: "dark" },
  { id: "gruvbox-dark", name: "Gruvbox Dark", mode: "dark" },
  { id: "solarized-dark", name: "Solarized Dark", mode: "dark" },
];

/** localStorage 키. 블로그와 /jj가 같은 값을 쓴다. 저장값: 'system'(OS 라이트/다크 따라감) 또는 테마 id */
export const THEME_KEY = "jj-theme";
export const SYSTEM = "system";
