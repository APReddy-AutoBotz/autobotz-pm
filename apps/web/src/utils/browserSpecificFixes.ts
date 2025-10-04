/**
 * Browser-specific fixes for input focus behavior
 * Detects browser type and applies appropriate fixes
 */

export interface BrowserInfo {
  name: string;
  version: string;
  isMobile: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  supportsTouch: boolean;
}

export class BrowserCompatibilityManager {
  private browserInfo: BrowserInfo;
  private fixes: Map<string, () => void> = new Map();

  constructor() {
    this.browserInfo = this.detectBrowser();
    this.initializeFixes();
  }

  private detectBrowser(): BrowserInfo {
    // Check if we're in a browser environment
    if (typeof navigator === 'undefined') {
      return {
        name: 'node',
        version: '',
        isMobile: false,
        isIOS: false,
        isAndroid: false,
        supportsTouch: false
      };
    }

    const userAgent = navigator.userAgent;
    const vendor = navigator.vendor || '';
    
    let name = 'unknown';
    let version = '';
    
    // Chrome detection
    if (/Chrome/.test(userAgent) && /Google Inc/.test(vendor)) {
      name = 'chrome';
      const match = userAgent.match(/Chrome\/(\d+)/);
      version = match ? match[1] : '';
    }
    // Firefox detection
    else if (/Firefox/.test(userAgent)) {
      name = 'firefox';
      const match = userAgent.match(/Firefox\/(\d+)/);
      version = match ? match[1] : '';
    }
    // Safari detection
    else if (/Safari/.test(userAgent) && /Apple Computer/.test(vendor)) {
      name = 'safari';
      const match = userAgent.match(/Version\/(\d+)/);
      version = match ? match[1] : '';
    }
    // Edge detection
    else if (/Edg/.test(userAgent)) {
      name = 'edge';
      const match = userAgent.match(/Edg\/(\d+)/);
      version = match ? match[1] : '';
    }

    const isMobile = /Mobi|Android/i.test(userAgent);
    const isIOS = /iPad|iPhone|iPod/.test(userAgent);
    const isAndroid = /Android/.test(userAgent);
    const supportsTouch = typeof window !== 'undefined' && 
      ('ontouchstart' in window || (navigator.maxTouchPoints && navigator.maxTouchPoints > 0));

    return {
      name,
      version,
      isMobile,
      isIOS,
      isAndroid,
      supportsTouch
    };
  }

  private initializeFixes(): void {
    // Chrome-specific fixes
    this.fixes.set('chrome', () => {
      this.applyChromeFixes();
    });

    // Firefox-specific fixes
    this.fixes.set('firefox', () => {
      this.applyFirefoxFixes();
    });

    // Safari-specific fixes
    this.fixes.set('safari', () => {
      this.applySafariFixes();
    });

    // Edge-specific fixes
    this.fixes.set('edge', () => {
      this.applyEdgeFixes();
    });

    // Mobile-specific fixes
    if (this.browserInfo.isMobile) {
      this.fixes.set('mobile', () => {
        this.applyMobileFixes();
      });
    }

    // iOS-specific fixes
    if (this.browserInfo.isIOS) {
      this.fixes.set('ios', () => {
        this.applyIOSFixes();
      });
    }
  }

  private applyChromeFixes(): void {
    if (typeof document === 'undefined') return;
    
    console.log('Applying Chrome-specific focus fixes');
    
    // Chrome sometimes has issues with rapid focus changes
    this.addEventListenerWithDebounce('focusin', (event) => {
      const target = event.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        // Ensure focus is properly set in Chrome
        setTimeout(() => {
          if (document.activeElement !== target) {
            target.focus();
          }
        }, 0);
      }
    });

    // Chrome-specific input event handling
    document.addEventListener('input', (event) => {
      const target = event.target as HTMLInputElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        // Prevent Chrome from losing focus during rapid typing
        if (document.activeElement !== target) {
          event.preventDefault();
          target.focus();
        }
      }
    });
  }

  private applyFirefoxFixes(): void {
    if (typeof document === 'undefined') return;
    
    console.log('Applying Firefox-specific focus fixes');
    
    // Firefox has different behavior with certain key events
    document.addEventListener('keydown', (event) => {
      const target = event.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        // Firefox-specific handling for Tab key
        if (event.key === 'Tab') {
          // Let Firefox handle Tab naturally
          return;
        }
        
        // Ensure focus remains during typing
        setTimeout(() => {
          if (document.activeElement !== target) {
            target.focus();
          }
        }, 0);
      }
    });

    // Firefox-specific paste handling
    document.addEventListener('paste', (event) => {
      const target = event.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        setTimeout(() => {
          if (document.activeElement !== target) {
            target.focus();
          }
        }, 10);
      }
    });
  }

  private applySafariFixes(): void {
    if (typeof document === 'undefined') return;
    
    console.log('Applying Safari-specific focus fixes');
    
    // Safari has unique touch and focus behavior
    if (this.browserInfo.supportsTouch) {
      document.addEventListener('touchstart', (event) => {
        const target = event.target as HTMLElement;
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
          // Safari touch focus fix
          setTimeout(() => {
            target.focus();
          }, 100);
        }
      });
    }

    // Safari-specific input handling
    document.addEventListener('input', (event) => {
      const target = event.target as HTMLInputElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        // Safari sometimes loses focus during composition
        if (document.activeElement !== target) {
          event.preventDefault();
          target.focus();
          // Restore cursor position
          const length = target.value.length;
          target.setSelectionRange(length, length);
        }
      }
    });

    // Safari-specific form validation handling
    document.addEventListener('invalid', (event) => {
      const target = event.target as HTMLInputElement;
      setTimeout(() => {
        target.focus();
      }, 0);
    });
  }

  private applyEdgeFixes(): void {
    if (typeof document === 'undefined') return;
    
    console.log('Applying Edge-specific focus fixes');
    
    // Edge has some Chrome-like behavior but with differences
    document.addEventListener('focusout', (event) => {
      const target = event.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        // Edge-specific focus restoration
        setTimeout(() => {
          if (document.activeElement === document.body) {
            target.focus();
          }
        }, 0);
      }
    });

    // Edge-specific keyboard handling
    document.addEventListener('keydown', (event) => {
      const target = event.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        if (event.key === 'Enter' && target.tagName === 'INPUT') {
          // Edge form submission behavior
          const form = target.closest('form');
          if (form) {
            event.preventDefault();
            // Keep focus on current input
            target.focus();
          }
        }
      }
    });
  }

  private applyMobileFixes(): void {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    
    console.log('Applying mobile-specific focus fixes');
    
    // Mobile viewport handling
    const initialViewportHeight = window.innerHeight;
    
    window.addEventListener('resize', () => {
      const currentHeight = window.innerHeight;
      const heightDifference = initialViewportHeight - currentHeight;
      
      // Virtual keyboard is likely open if height decreased significantly
      if (heightDifference > 150) {
        const activeElement = document.activeElement as HTMLElement;
        if (activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA')) {
          // Scroll active element into view
          setTimeout(() => {
            activeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 300);
        }
      }
    });

    // Mobile touch sequence handling
    let touchStartTarget: HTMLElement | null = null;
    
    document.addEventListener('touchstart', (event) => {
      touchStartTarget = event.target as HTMLElement;
    });
    
    document.addEventListener('touchend', (event) => {
      const target = event.target as HTMLElement;
      if (target === touchStartTarget && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        // Ensure focus on mobile touch
        setTimeout(() => {
          target.focus();
        }, 100);
      }
      touchStartTarget = null;
    });
  }

  private applyIOSFixes(): void {
    if (typeof document === 'undefined') return;
    
    console.log('Applying iOS-specific focus fixes');
    
    // iOS Safari specific fixes
    document.addEventListener('focusin', (event) => {
      const target = event.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        // iOS focus fix - prevent zoom
        const viewport = document.querySelector('meta[name="viewport"]');
        if (viewport) {
          const originalContent = viewport.getAttribute('content');
          viewport.setAttribute('content', originalContent + ', user-scalable=no');
          
          setTimeout(() => {
            viewport.setAttribute('content', originalContent || '');
          }, 500);
        }
        
        // Scroll into view for iOS
        setTimeout(() => {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 300);
      }
    });

    // iOS keyboard handling
    document.addEventListener('keydown', (event) => {
      const target = event.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        // iOS-specific key handling
        if (event.key === 'Enter') {
          // Prevent iOS from losing focus on Enter
          event.preventDefault();
          target.focus();
        }
      }
    });
  }

  private addEventListenerWithDebounce(eventType: string, handler: (event: Event) => void, delay: number = 50): void {
    if (typeof document === 'undefined') return;
    
    let timeoutId: number;
    
    document.addEventListener(eventType, (event) => {
      clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        handler(event);
      }, delay);
    });
  }

  public applyFixes(): void {
    // Skip if not in browser environment
    if (typeof document === 'undefined' || typeof window === 'undefined') {
      console.log('Skipping browser fixes - not in browser environment');
      return;
    }

    console.log(`Applying fixes for ${this.browserInfo.name} browser`);
    
    // Apply browser-specific fixes
    const browserFix = this.fixes.get(this.browserInfo.name);
    if (browserFix) {
      browserFix();
    }

    // Apply mobile fixes if needed
    if (this.browserInfo.isMobile) {
      const mobileFix = this.fixes.get('mobile');
      if (mobileFix) {
        mobileFix();
      }
    }

    // Apply iOS fixes if needed
    if (this.browserInfo.isIOS) {
      const iosFix = this.fixes.get('ios');
      if (iosFix) {
        iosFix();
      }
    }
  }

  public getBrowserInfo(): BrowserInfo {
    return { ...this.browserInfo };
  }

  public isBrowserSupported(): boolean {
    const supportedBrowsers = ['chrome', 'firefox', 'safari', 'edge'];
    return supportedBrowsers.includes(this.browserInfo.name);
  }

  public getCompatibilityReport(): string {
    const info = this.browserInfo;
    return `
Browser Compatibility Report:
- Browser: ${info.name} ${info.version}
- Mobile: ${info.isMobile}
- iOS: ${info.isIOS}
- Android: ${info.isAndroid}
- Touch Support: ${info.supportsTouch}
- Supported: ${this.isBrowserSupported()}
    `.trim();
  }
}

// Export singleton instance
export const browserCompatibility = new BrowserCompatibilityManager();