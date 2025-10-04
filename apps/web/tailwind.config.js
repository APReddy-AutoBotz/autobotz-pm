/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "../../packages/ui/src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      // Enterprise Brand System - Primary Tokens
      colors: {
        brand: {
          primary: '#0B2447',    // Deep Navy - Primary brand color for headers/backgrounds
          elevated: '#132E57',   // Oxford Blue - Elevated surfaces and cards
          surface: '#0F172A',    // Ink - Text-heavy panes and dark surfaces
          accent: '#FDB515',     // Gold - Primary CTAs and indicators only
          paper: '#F8FAFC',      // Light page backgrounds and cards
          gray: '#6B7280'        // Secondary text and borders
        },
        state: {
          success: '#10B981',    // Green for success states
          warn: '#F59E0B',       // Amber for warnings
          danger: '#EF4444'      // Red for errors and destructive actions
        },
        // Legacy colors for backward compatibility (will be removed)
        'deep-navy': '#0B2447',
        'oxford-blue': '#132E57', 
        'enterprise-gold': '#FDB515',
        'steel': '#2E4A67',
        'off-white': '#F8FAFC',
        'ink': '#0F172A',
        'cool-gray': '#6B7280',
        'success': '#10B981',
        'warning': '#F59E0B', 
        'danger': '#EF4444'
      },
      
      // Enterprise Typography System
      fontFamily: {
        sans: ['Inter', 'system-ui', 'Segoe UI', 'Roboto', 'Arial', 'sans-serif'],
        display: ['Inter', 'system-ui', 'Segoe UI', 'Roboto', 'Arial', 'sans-serif']
      },
      
      // Enterprise Spacing System (smoother rhythm)
      spacing: {
        '18': '4.5rem',
        '22': '5.5rem',
        'safe-top': 'env(safe-area-inset-top)',
        'safe-bottom': 'env(safe-area-inset-bottom)',
        'safe-left': 'env(safe-area-inset-left)',
        'safe-right': 'env(safe-area-inset-right)',
      },
      
      // Enterprise Border Radius
      borderRadius: {
        'xl2': '1.25rem'  // Alternative to rounded-2xl
      },
      
      // Enterprise Shadow System
      boxShadow: {
        'elev-1': '0 1px 2px rgba(0,0,0,.06), 0 1px 1px rgba(16,23,42,.04)',
        'elev-2': '0 4px 16px rgba(0,0,0,.10)',
        'focus': '0 0 0 3px rgba(253,181,21,.35)'  // Brand accent focus ring
      },
      
      // Enterprise Transition System
      transitionDuration: {
        'fast': '120ms',
        'base': '200ms'
      },
      
      // Mobile-first breakpoints
      screens: {
        'xs': '475px',
        'sm': '640px',
        'md': '768px',
        'lg': '1024px',
        'xl': '1280px',
        '2xl': '1536px',
      },
      
      // Touch-friendly sizes
      minHeight: {
        'touch': '44px',
      },
      minWidth: {
        'touch': '44px',
      },
      maxWidth: {
        '8xl': '1280px'
      },
      // Enterprise Animation System
      animation: {
        'bounce-gentle': 'bounce-gentle 2s infinite',
        'pulse-slow': 'pulse 3s infinite',
        'slide-up': 'slide-up 0.3s ease-out',
        'slide-down': 'slide-down 0.3s ease-out',
        'fade-in': 'fade-in 0.2s ease-out',
        'shimmer': 'shimmer 2s infinite',
      },
      keyframes: {
        'bounce-gentle': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-5px)' },
        },
        'slide-up': {
          '0%': { transform: 'translateY(100%)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        'slide-down': {
          '0%': { transform: 'translateY(-100%)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'shimmer': {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
      },
      
      // Enterprise Typography Scale
      fontSize: {
        'xs': ['0.75rem', { lineHeight: '1rem' }],
        'sm': ['0.875rem', { lineHeight: '1.25rem' }],
        'base': ['1rem', { lineHeight: '1.5rem' }],
        'lg': ['1.125rem', { lineHeight: '1.75rem' }],
        'xl': ['1.25rem', { lineHeight: '1.75rem' }],
        '2xl': ['1.5rem', { lineHeight: '2rem' }],
        '3xl': ['1.875rem', { lineHeight: '2.25rem' }],
        '4xl': ['2.25rem', { lineHeight: '2.5rem' }],
        '5xl': ['3rem', { lineHeight: '1' }],
        '6xl': ['3.75rem', { lineHeight: '1' }],
      },
    },
  },
  plugins: [
    // Enterprise utilities and components
    function({ addUtilities, addComponents }) {
      // Enterprise utility classes
      const newUtilities = {
        // Focus ring utility using brand token
        '.focus-ring:focus': {
          boxShadow: '0 0 0 3px rgba(253,181,21,.35)',
          outline: '0',
        },
        
        // Touch-friendly utilities
        '.touch-target': {
          minHeight: '44px',
          minWidth: '44px',
        },
        '.touch-action-none': {
          touchAction: 'none',
        },
        '.touch-action-pan-x': {
          touchAction: 'pan-x',
        },
        '.touch-action-pan-y': {
          touchAction: 'pan-y',
        },
        
        // Safe area utilities
        '.safe-area-inset': {
          paddingTop: 'env(safe-area-inset-top)',
          paddingRight: 'env(safe-area-inset-right)',
          paddingBottom: 'env(safe-area-inset-bottom)',
          paddingLeft: 'env(safe-area-inset-left)',
        },
        '.safe-area-inset-x': {
          paddingLeft: 'env(safe-area-inset-left)',
          paddingRight: 'env(safe-area-inset-right)',
        },
        '.safe-area-inset-y': {
          paddingTop: 'env(safe-area-inset-top)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        },
        
        // Mobile-specific utilities
        '.mobile-scroll': {
          '-webkit-overflow-scrolling': 'touch',
          overflowScrolling: 'touch',
        },
        '.mobile-tap-highlight': {
          '-webkit-tap-highlight-color': 'rgba(0, 0, 0, 0.1)',
        },
        '.mobile-no-tap-highlight': {
          '-webkit-tap-highlight-color': 'transparent',
        },
        
        // Line clamping
        '.line-clamp-1': {
          overflow: 'hidden',
          display: '-webkit-box',
          '-webkit-box-orient': 'vertical',
          '-webkit-line-clamp': '1',
        },
        '.line-clamp-2': {
          overflow: 'hidden',
          display: '-webkit-box',
          '-webkit-box-orient': 'vertical',
          '-webkit-line-clamp': '2',
        },
        '.line-clamp-3': {
          overflow: 'hidden',
          display: '-webkit-box',
          '-webkit-box-orient': 'vertical',
          '-webkit-line-clamp': '3',
        },
      };
      
      addUtilities(newUtilities, ['responsive', 'hover', 'focus']);
    },
  ],
};