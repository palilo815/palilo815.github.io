import { bindThemePicker } from "@/themes/theme-picker";

bindThemePicker();

// Re-run after View Transitions navigation.
document.addEventListener("astro:after-swap", bindThemePicker);

// Carry the theme-color value across View Transitions to prevent the
// Android navigation bar from flashing during page transitions.
document.addEventListener("astro:before-swap", event => {
  const color = document
    .querySelector("meta[name='theme-color']")
    ?.getAttribute("content");
  if (color) {
    (event as { newDocument: Document }).newDocument
      .querySelector("meta[name='theme-color']")
      ?.setAttribute("content", color);
  }
});
