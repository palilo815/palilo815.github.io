/** base(/jj/)를 붙인 내부 링크. 항상 / 로 끝난다 (trailingSlash: 'always'). */
export function url(path = ""): string {
  const base = `${import.meta.env.BASE_URL.replace(/\/$/, "")}/jj`;
  const clean = path.replace(/^\/|\/$/g, "");
  return clean ? `${base}/${clean}/` : `${base}/`;
}

/** 블로그(같은 도메인의 루트) */
export const BLOG_URL = "/";
