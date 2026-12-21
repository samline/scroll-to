// Portable equivalent of Select.astro for standalone HTML and copied recipes.
// Keep the native picker and keyboard behavior. The two strokes use currentColor.
export const exampleSelect = (selector: string) => `${selector} {
  appearance: none;
  box-sizing: border-box;
  max-width: 100%;
  min-width: 0;
  min-height: 2.75rem;
  padding-inline: 0.875rem 2.75rem;
  background-image:
    linear-gradient(45deg, transparent 39%, currentColor 40% 60%, transparent 61%),
    linear-gradient(135deg, transparent 39%, currentColor 40% 60%, transparent 61%);
  background-position: right 1.375rem center, right 1rem center;
  background-size: 0.375rem 0.375rem;
  background-repeat: no-repeat;
  cursor: pointer;
}
${selector}:dir(rtl) {
  background-position: left 1rem center, left 1.375rem center;
}
${selector}:disabled {
  cursor: not-allowed;
}
@media (forced-colors: active) {
  ${selector} {
    appearance: auto;
    background-image: none;
    padding-inline-end: 0.875rem;
  }
}`
