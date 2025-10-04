export const isTypingContext = (el: EventTarget | null): boolean =>
  !!(el as HTMLElement | null)?.closest('input, textarea, [contenteditable="true"]');

export function guardShortcut(e: KeyboardEvent): boolean {
  // Global kill switch to quickly prove if shortcuts are the culprit
  // Set via Vite env: VITE_DISABLE_SHORTCUTS=true
  if (import.meta.env.VITE_DISABLE_SHORTCUTS === 'true') return false;
  
  // NEVER block typing contexts
  if (isTypingContext(e.target)) return false;
  
  return true;
}