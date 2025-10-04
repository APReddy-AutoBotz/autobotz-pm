/**
 * Typing Context Detection Utility
 * 
 * This utility provides functions to detect when a user is actively typing
 * in input fields, textareas, or contenteditable elements. It's used by
 * global keyboard handlers to prevent shortcuts from interfering with
 * normal text input.
 */

/**
 * Checks if the given element is an input element that accepts text
 */
export function isInputElement(element: HTMLElement): boolean {
  if (element.tagName === 'INPUT') {
    const input = element as HTMLInputElement;
    const textInputTypes = [
      'text', 'email', 'password', 'search', 'tel', 'url', 'textarea'
    ];
    return textInputTypes.includes(input.type.toLowerCase());
  }
  return false;
}

/**
 * Checks if the given element is a textarea
 */
export function isTextareaElement(element: HTMLElement): boolean {
  return element.tagName === 'TEXTAREA';
}

/**
 * Checks if the given element is contenteditable
 */
export function isContentEditableElement(element: HTMLElement): boolean {
  return element.contentEditable === 'true' || 
         element.getAttribute('contenteditable') === 'true';
}

/**
 * Checks if the element is within a typing context by traversing up the DOM tree
 */
export function isWithinTypingContext(element: HTMLElement): boolean {
  let current: HTMLElement | null = element;
  
  while (current) {
    if (isInputElement(current) || 
        isTextareaElement(current) || 
        isContentEditableElement(current)) {
      return true;
    }
    current = current.parentElement;
  }
  
  return false;
}

/**
 * Main function to detect if the event target is in a typing context
 * This is the primary function that should be used by global keyboard handlers
 * 
 * @param target - The event target from a keyboard event
 * @returns true if the user is typing in an input field, false otherwise
 */
export function isTypingContext(target: EventTarget | null): boolean {
  if (!target) {
    return false;
  }

  // Handle the case where target is not an HTMLElement
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  const element = target as HTMLElement;

  // Direct check - is this element itself a typing context?
  if (isInputElement(element) || 
      isTextareaElement(element) || 
      isContentEditableElement(element)) {
    return true;
  }

  // Check if element is within a typing context (for nested elements)
  return isWithinTypingContext(element);
}

/**
 * Utility function to check if global shortcuts should be blocked
 * This provides a more semantic name for use in keyboard event handlers
 */
export function shouldBlockShortcuts(target: EventTarget | null): boolean {
  return isTypingContext(target);
}

// Default export for convenience
export default isTypingContext;