/**
 * AutoBotZ PM Animation System
 * Intelligent animations with accessibility support
 */

// Animation durations (respects prefers-reduced-motion)
export const animationDurations = {
  fast: '150ms',
  normal: '300ms',
  slow: '500ms',
  slower: '750ms',
} as const;

// Easing functions
export const easingFunctions = {
  easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
  easeOut: 'cubic-bezier(0, 0, 0.2, 1)',
  easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
  bounce: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
  elastic: 'cubic-bezier(0.175, 0.885, 0.32, 1.275)',
} as const;

// Keyframe animations
export const keyframes = {
  // Pulse animation for active states
  pulse: `
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.7; }
    }
  `,
  
  // Glow effect for important elements
  glow: `
    @keyframes glow {
      0%, 100% { box-shadow: 0 0 5px currentColor; }
      50% { box-shadow: 0 0 20px currentColor, 0 0 30px currentColor; }
    }
  `,
  
  // Shake animation for errors
  shake: `
    @keyframes shake {
      0%, 100% { transform: translateX(0); }
      10%, 30%, 50%, 70%, 90% { transform: translateX(-2px); }
      20%, 40%, 60%, 80% { transform: translateX(2px); }
    }
  `,
  
  // Slide in from right (for drawers)
  slideInRight: `
    @keyframes slideInRight {
      from { transform: translateX(100%); }
      to { transform: translateX(0); }
    }
  `,
  
  // Slide in from left
  slideInLeft: `
    @keyframes slideInLeft {
      from { transform: translateX(-100%); }
      to { transform: translateX(0); }
    }
  `,
  
  // Fade in with scale
  fadeInScale: `
    @keyframes fadeInScale {
      from { 
        opacity: 0; 
        transform: scale(0.95); 
      }
      to { 
        opacity: 1; 
        transform: scale(1); 
      }
    }
  `,
  
  // Gradient sweep for loading states
  gradientSweep: `
    @keyframes gradientSweep {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }
  `,
  
  // Celebration animation for completed tasks
  celebration: `
    @keyframes celebration {
      0% { transform: scale(1); }
      25% { transform: scale(1.1) rotate(5deg); }
      50% { transform: scale(1.05) rotate(-5deg); }
      75% { transform: scale(1.1) rotate(3deg); }
      100% { transform: scale(1) rotate(0deg); }
    }
  `,
  
  // Holographic effect for AI elements
  holographic: `
    @keyframes holographic {
      0% { 
        background-position: 0% 50%;
        filter: hue-rotate(0deg);
      }
      50% { 
        background-position: 100% 50%;
        filter: hue-rotate(180deg);
      }
      100% { 
        background-position: 0% 50%;
        filter: hue-rotate(360deg);
      }
    }
  `,
  
  // Typing indicator
  typing: `
    @keyframes typing {
      0%, 60%, 100% { transform: translateY(0); }
      30% { transform: translateY(-10px); }
    }
  `,
  
  // Progress bar fill
  progressFill: `
    @keyframes progressFill {
      from { width: 0%; }
      to { width: var(--progress-width, 100%); }
    }
  `,
} as const;

// Animation classes
export const animationClasses = {
  // Hover effects
  hoverScale: 'transition-transform duration-200 ease-out hover:scale-105',
  hoverGlow: 'transition-shadow duration-300 ease-out hover:shadow-lg hover:shadow-current/20',
  hoverLift: 'transition-all duration-200 ease-out hover:-translate-y-1 hover:shadow-lg',
  
  // Focus effects
  focusRing: 'focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-current',
  focusGlow: 'focus:outline-none focus:shadow-[0_0_0_3px_currentColor] focus:shadow-current/30',
  
  // Loading states
  loadingPulse: 'animate-pulse',
  loadingSpin: 'animate-spin',
  loadingBounce: 'animate-bounce',
  
  // State transitions
  fadeIn: 'animate-[fadeInScale_300ms_ease-out]',
  slideIn: 'animate-[slideInRight_300ms_ease-out]',
  slideInLeft: 'animate-[slideInLeft_300ms_ease-out]',
  
  // Interactive feedback
  buttonPress: 'active:scale-95 transition-transform duration-75',
  cardHover: 'transition-all duration-200 hover:shadow-xl hover:-translate-y-1',
  
  // Special effects
  celebration: 'animate-[celebration_600ms_ease-out]',
  shake: 'animate-[shake_500ms_ease-in-out]',
  glow: 'animate-[glow_2s_ease-in-out_infinite]',
  holographic: 'animate-[holographic_3s_ease-in-out_infinite]',
  
  // Reduced motion alternatives
  reducedMotion: {
    hoverScale: 'transition-colors duration-200',
    hoverGlow: 'transition-colors duration-300',
    hoverLift: 'transition-colors duration-200',
    fadeIn: 'opacity-100',
    slideIn: 'transform-none',
    celebration: 'transition-colors duration-300',
    shake: 'transition-colors duration-200',
  },
} as const;

// Micro-interaction helpers
export const microInteractions = {
  // Button interactions
  button: {
    default: 'transition-all duration-150 ease-out',
    hover: 'hover:brightness-110 hover:scale-102',
    active: 'active:scale-98 active:brightness-95',
    focus: 'focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-current/50',
  },
  
  // Card interactions
  card: {
    default: 'transition-all duration-200 ease-out',
    hover: 'hover:shadow-lg hover:-translate-y-0.5',
    active: 'active:scale-99',
  },
  
  // Input interactions
  input: {
    default: 'transition-all duration-200 ease-out',
    focus: 'focus:ring-2 focus:ring-current/20 focus:border-current',
    error: 'border-red-500 focus:ring-red-500/20',
    success: 'border-green-500 focus:ring-green-500/20',
  },
  
  // Modal interactions
  modal: {
    overlay: 'animate-[fadeInScale_200ms_ease-out]',
    content: 'animate-[fadeInScale_300ms_ease-out_100ms_both]',
    exit: 'animate-[fadeInScale_200ms_ease-in_reverse]',
  },
  
  // Drawer interactions
  drawer: {
    slideIn: 'animate-[slideInRight_300ms_ease-out]',
    slideOut: 'animate-[slideInRight_300ms_ease-in_reverse]',
    overlay: 'animate-[fadeInScale_200ms_ease-out]',
  },
} as const;

// CSS custom properties for dynamic animations
export const cssVariables = {
  '--animation-duration-fast': animationDurations.fast,
  '--animation-duration-normal': animationDurations.normal,
  '--animation-duration-slow': animationDurations.slow,
  '--animation-duration-slower': animationDurations.slower,
  '--easing-ease-in-out': easingFunctions.easeInOut,
  '--easing-ease-out': easingFunctions.easeOut,
  '--easing-ease-in': easingFunctions.easeIn,
  '--easing-bounce': easingFunctions.bounce,
  '--easing-elastic': easingFunctions.elastic,
} as const;

// Generate all keyframes as CSS string
export const allKeyframes = Object.values(keyframes).join('\n');

// Utility function to get animation class based on reduced motion preference
export function getAnimationClass(
  normalClass: string, 
  reducedMotionClass?: string,
  respectsReducedMotion = true
): string {
  if (!respectsReducedMotion) return normalClass;
  
  return `${normalClass} motion-reduce:${reducedMotionClass || 'transform-none'}`;
}

// Utility function to create custom animation
export function createAnimation(
  name: string,
  duration: keyof typeof animationDurations = 'normal',
  easing: keyof typeof easingFunctions = 'easeInOut',
  delay = '0ms',
  fillMode: 'none' | 'forwards' | 'backwards' | 'both' = 'none'
): string {
  return `${name} ${animationDurations[duration]} ${easingFunctions[easing]} ${delay} ${fillMode}`;
}