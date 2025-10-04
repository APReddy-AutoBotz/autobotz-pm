/**
 * Tests for AutoBotZ PM Animation System
 */

import { describe, it, expect } from 'vitest';
import {
  animationDurations,
  easingFunctions,
  keyframes,
  animationClasses,
  microInteractions,
  cssVariables,
  allKeyframes,
  getAnimationClass,
  createAnimation,
} from '../animations';

describe('Animation Durations', () => {
  it('should have all required durations', () => {
    expect(animationDurations.fast).toBe('150ms');
    expect(animationDurations.normal).toBe('300ms');
    expect(animationDurations.slow).toBe('500ms');
    expect(animationDurations.slower).toBe('750ms');
  });
});

describe('Easing Functions', () => {
  it('should have all required easing functions', () => {
    expect(easingFunctions.easeInOut).toBe('cubic-bezier(0.4, 0, 0.2, 1)');
    expect(easingFunctions.easeOut).toBe('cubic-bezier(0, 0, 0.2, 1)');
    expect(easingFunctions.easeIn).toBe('cubic-bezier(0.4, 0, 1, 1)');
    expect(easingFunctions.bounce).toBe('cubic-bezier(0.68, -0.55, 0.265, 1.55)');
    expect(easingFunctions.elastic).toBe('cubic-bezier(0.175, 0.885, 0.32, 1.275)');
  });
});

describe('Keyframes', () => {
  it('should have pulse animation', () => {
    expect(keyframes.pulse).toContain('@keyframes pulse');
    expect(keyframes.pulse).toContain('opacity: 1');
    expect(keyframes.pulse).toContain('opacity: 0.7');
  });

  it('should have glow animation', () => {
    expect(keyframes.glow).toContain('@keyframes glow');
    expect(keyframes.glow).toContain('box-shadow');
  });

  it('should have shake animation', () => {
    expect(keyframes.shake).toContain('@keyframes shake');
    expect(keyframes.shake).toContain('translateX');
  });

  it('should have slide animations', () => {
    expect(keyframes.slideInRight).toContain('@keyframes slideInRight');
    expect(keyframes.slideInLeft).toContain('@keyframes slideInLeft');
    expect(keyframes.slideInRight).toContain('translateX(100%)');
    expect(keyframes.slideInLeft).toContain('translateX(-100%)');
  });

  it('should have fade in scale animation', () => {
    expect(keyframes.fadeInScale).toContain('@keyframes fadeInScale');
    expect(keyframes.fadeInScale).toContain('opacity: 0');
    expect(keyframes.fadeInScale).toContain('scale(0.95)');
  });

  it('should have special effect animations', () => {
    expect(keyframes.celebration).toContain('@keyframes celebration');
    expect(keyframes.holographic).toContain('@keyframes holographic');
    expect(keyframes.gradientSweep).toContain('@keyframes gradientSweep');
  });

  it('should have utility animations', () => {
    expect(keyframes.typing).toContain('@keyframes typing');
    expect(keyframes.progressFill).toContain('@keyframes progressFill');
  });
});

describe('Animation Classes', () => {
  it('should have hover effects', () => {
    expect(animationClasses.hoverScale).toContain('hover:scale-105');
    expect(animationClasses.hoverGlow).toContain('hover:shadow-lg');
    expect(animationClasses.hoverLift).toContain('hover:-translate-y-1');
  });

  it('should have focus effects', () => {
    expect(animationClasses.focusRing).toContain('focus:ring-2');
    expect(animationClasses.focusGlow).toContain('focus:shadow-');
  });

  it('should have loading states', () => {
    expect(animationClasses.loadingPulse).toBe('animate-pulse');
    expect(animationClasses.loadingSpin).toBe('animate-spin');
    expect(animationClasses.loadingBounce).toBe('animate-bounce');
  });

  it('should have state transitions', () => {
    expect(animationClasses.fadeIn).toContain('animate-[fadeInScale_300ms_ease-out]');
    expect(animationClasses.slideIn).toContain('animate-[slideInRight_300ms_ease-out]');
  });

  it('should have interactive feedback', () => {
    expect(animationClasses.buttonPress).toContain('active:scale-95');
    expect(animationClasses.cardHover).toContain('hover:shadow-xl');
  });

  it('should have special effects', () => {
    expect(animationClasses.celebration).toContain('animate-[celebration_600ms_ease-out]');
    expect(animationClasses.shake).toContain('animate-[shake_500ms_ease-in-out]');
    expect(animationClasses.glow).toContain('animate-[glow_2s_ease-in-out_infinite]');
    expect(animationClasses.holographic).toContain('animate-[holographic_3s_ease-in-out_infinite]');
  });

  it('should have reduced motion alternatives', () => {
    expect(animationClasses.reducedMotion.hoverScale).toBe('transition-colors duration-200');
    expect(animationClasses.reducedMotion.fadeIn).toBe('opacity-100');
    expect(animationClasses.reducedMotion.slideIn).toBe('transform-none');
  });
});

describe('Micro-interactions', () => {
  it('should have button interactions', () => {
    const button = microInteractions.button;
    expect(button.default).toContain('transition-all');
    expect(button.hover).toContain('hover:brightness-110');
    expect(button.active).toContain('active:scale-98');
    expect(button.focus).toContain('focus:ring-2');
  });

  it('should have card interactions', () => {
    const card = microInteractions.card;
    expect(card.default).toContain('transition-all');
    expect(card.hover).toContain('hover:shadow-lg');
    expect(card.active).toContain('active:scale-99');
  });

  it('should have input interactions', () => {
    const input = microInteractions.input;
    expect(input.default).toContain('transition-all');
    expect(input.focus).toContain('focus:ring-2');
    expect(input.error).toContain('border-red-500');
    expect(input.success).toContain('border-green-500');
  });

  it('should have modal interactions', () => {
    const modal = microInteractions.modal;
    expect(modal.overlay).toContain('animate-[fadeInScale');
    expect(modal.content).toContain('animate-[fadeInScale');
    expect(modal.exit).toContain('reverse');
  });

  it('should have drawer interactions', () => {
    const drawer = microInteractions.drawer;
    expect(drawer.slideIn).toContain('animate-[slideInRight');
    expect(drawer.slideOut).toContain('reverse');
    expect(drawer.overlay).toContain('animate-[fadeInScale');
  });
});

describe('CSS Variables', () => {
  it('should have animation duration variables', () => {
    expect(cssVariables['--animation-duration-fast']).toBe(animationDurations.fast);
    expect(cssVariables['--animation-duration-normal']).toBe(animationDurations.normal);
    expect(cssVariables['--animation-duration-slow']).toBe(animationDurations.slow);
    expect(cssVariables['--animation-duration-slower']).toBe(animationDurations.slower);
  });

  it('should have easing function variables', () => {
    expect(cssVariables['--easing-ease-in-out']).toBe(easingFunctions.easeInOut);
    expect(cssVariables['--easing-ease-out']).toBe(easingFunctions.easeOut);
    expect(cssVariables['--easing-ease-in']).toBe(easingFunctions.easeIn);
    expect(cssVariables['--easing-bounce']).toBe(easingFunctions.bounce);
    expect(cssVariables['--easing-elastic']).toBe(easingFunctions.elastic);
  });
});

describe('All Keyframes', () => {
  it('should combine all keyframes into a single string', () => {
    expect(allKeyframes).toContain('@keyframes pulse');
    expect(allKeyframes).toContain('@keyframes glow');
    expect(allKeyframes).toContain('@keyframes shake');
    expect(allKeyframes).toContain('@keyframes slideInRight');
    expect(allKeyframes).toContain('@keyframes celebration');
    expect(allKeyframes).toContain('@keyframes holographic');
  });

  it('should be a valid CSS string', () => {
    expect(typeof allKeyframes).toBe('string');
    expect(allKeyframes.length).toBeGreaterThan(0);
  });
});

describe('Utility Functions', () => {
  describe('getAnimationClass', () => {
    it('should return normal class when not respecting reduced motion', () => {
      const result = getAnimationClass('animate-bounce', 'transition-opacity', false);
      expect(result).toBe('animate-bounce');
    });

    it('should add reduced motion fallback', () => {
      const result = getAnimationClass('animate-bounce', 'transition-opacity', true);
      expect(result).toBe('animate-bounce motion-reduce:transition-opacity');
    });

    it('should use default fallback', () => {
      const result = getAnimationClass('animate-bounce');
      expect(result).toBe('animate-bounce motion-reduce:transform-none');
    });
  });

  describe('createAnimation', () => {
    it('should create animation with default values', () => {
      const animation = createAnimation('fadeIn');
      expect(animation).toBe('fadeIn 300ms cubic-bezier(0.4, 0, 0.2, 1) 0ms none');
    });

    it('should create animation with custom values', () => {
      const animation = createAnimation('slideIn', 'fast', 'bounce', '100ms', 'forwards');
      expect(animation).toBe('slideIn 150ms cubic-bezier(0.68, -0.55, 0.265, 1.55) 100ms forwards');
    });

    it('should handle all duration options', () => {
      expect(createAnimation('test', 'fast')).toContain('150ms');
      expect(createAnimation('test', 'normal')).toContain('300ms');
      expect(createAnimation('test', 'slow')).toContain('500ms');
      expect(createAnimation('test', 'slower')).toContain('750ms');
    });

    it('should handle all easing options', () => {
      expect(createAnimation('test', 'normal', 'easeIn')).toContain('cubic-bezier(0.4, 0, 1, 1)');
      expect(createAnimation('test', 'normal', 'easeOut')).toContain('cubic-bezier(0, 0, 0.2, 1)');
      expect(createAnimation('test', 'normal', 'bounce')).toContain('cubic-bezier(0.68, -0.55, 0.265, 1.55)');
      expect(createAnimation('test', 'normal', 'elastic')).toContain('cubic-bezier(0.175, 0.885, 0.32, 1.275)');
    });

    it('should handle all fill mode options', () => {
      expect(createAnimation('test', 'normal', 'easeInOut', '0ms', 'none')).toContain('none');
      expect(createAnimation('test', 'normal', 'easeInOut', '0ms', 'forwards')).toContain('forwards');
      expect(createAnimation('test', 'normal', 'easeInOut', '0ms', 'backwards')).toContain('backwards');
      expect(createAnimation('test', 'normal', 'easeInOut', '0ms', 'both')).toContain('both');
    });
  });
});

describe('Animation System Integration', () => {
  it('should have consistent naming conventions', () => {
    // Check that all animation classes follow consistent naming
    Object.keys(animationClasses).forEach(key => {
      if (key !== 'reducedMotion') {
        const value = animationClasses[key as keyof typeof animationClasses];
        expect(typeof value).toBe('string');
      }
    });
  });

  it('should have consistent micro-interaction structure', () => {
    Object.values(microInteractions).forEach(interaction => {
      expect(interaction).toHaveProperty('default');
    });
  });

  it('should have valid CSS custom properties', () => {
    Object.entries(cssVariables).forEach(([key, value]) => {
      expect(key).toMatch(/^--/); // Should start with --
      expect(typeof value).toBe('string');
      expect(value.length).toBeGreaterThan(0);
    });
  });
});