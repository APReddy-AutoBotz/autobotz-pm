/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "../../packages/ui/src/**/*.{js,ts,jsx,tsx}"
  ],
  // Optimize CSS bundle size
  corePlugins: {
    // Disable unused core plugins to reduce bundle size
    preflight: true,
    container: false,
    accessibility: true,
    pointerEvents: true,
    visibility: true,
    position: true,
    inset: true,
    isolation: false,
    zIndex: true,
    order: false,
    gridColumn: false,
    gridColumnStart: false,
    gridColumnEnd: false,
    gridRow: false,
    gridRowStart: false,
    gridRowEnd: false,
    float: false,
    clear: false,
    margin: true,
    boxSizing: true,
    display: true,
    aspectRatio: false,
    height: true,
    maxHeight: true,
    minHeight: true,
    width: true,
    minWidth: true,
    maxWidth: true,
    flex: true,
    flexShrink: true,
    flexGrow: true,
    flexBasis: true,
    tableLayout: false,
    borderCollapse: false,
    borderSpacing: false,
    transformOrigin: false,
    translate: true,
    rotate: false,
    skew: false,
    scale: false,
    transform: true,
    animation: true,
    cursor: true,
    touchAction: true,
    userSelect: true,
    resize: false,
    scrollSnapType: false,
    scrollSnapAlign: false,
    scrollSnapStop: false,
    scrollMargin: false,
    scrollPadding: false,
    listStylePosition: false,
    listStyleType: false,
    appearance: true,
    columns: false,
    breakBefore: false,
    breakInside: false,
    breakAfter: false,
    gridAutoColumns: false,
    gridAutoFlow: false,
    gridAutoRows: false,
    gridTemplateColumns: false,
    gridTemplateRows: false,
    flexDirection: true,
    flexWrap: true,
    placeContent: false,
    placeItems: false,
    alignContent: false,
    alignItems: true,
    justifyContent: true,
    justifyItems: false,
    gap: true,
    space: true,
    divideWidth: false,
    divideColor: false,
    divideStyle: false,
    divideOpacity: false,
    placeSelf: false,
    alignSelf: false,
    justifySelf: false,
    overflow: true,
    overscrollBehavior: false,
    scrollBehavior: false,
    textOverflow: true,
    whitespace: true,
    wordBreak: false,
    hyphens: false,
    content: false
  },
  theme: {
    extend: {
      colors: {
        // Optimized Brand Token System - only essential colors
        brand: {
          primary: '#0B2447',      // Deep Navy - Primary brand color
          surface: '#0F172A',      // Dark surface for elevated elements  
          elevated: '#132E57',     // Elevated surfaces and cards
          accent: '#FDB515',       // Gold accent for CTAs and highlights
          paper: '#F8FAFC',        // Light background paper color
          gray: '#6B7280'          // Neutral gray for text and borders
        },
        state: {
          success: '#10B981',      // Green for success states
          warn: '#F59E0B',         // Amber for warnings  
          danger: '#EF4444'        // Red for errors and destructive actions
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif']
      },
      fontSize: {
        xs: ['0.75rem', { lineHeight: '1rem' }],
        sm: ['0.875rem', { lineHeight: '1.25rem' }],
        base: ['1rem', { lineHeight: '1.5rem' }],
        lg: ['1.125rem', { lineHeight: '1.75rem' }],
        xl: ['1.25rem', { lineHeight: '1.75rem' }],
        '2xl': ['1.5rem', { lineHeight: '2rem' }],
        '3xl': ['1.875rem', { lineHeight: '2.25rem' }]
      },
      fontWeight: {
        normal: '400',
        medium: '500',
        semibold: '600',
        bold: '700'
      },
      spacing: {
        18: '4.5rem'
      },
      boxShadow: {
        'focus': '0 0 0 3px rgba(253, 181, 21, 0.3)',
        'elev-1': '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
        'elev-2': '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
      },
      borderRadius: {
        xl2: '1rem'
      },
      transitionDuration: {
        base: '200ms',
        fast: '150ms'
      },
      animation: {
        shimmer: 'shimmer 2s linear infinite'
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-200px 0' },
          '100%': { backgroundPosition: 'calc(200px + 100%) 0' }
        }
      }
    }
  },
  plugins: [
    // Only include essential plugins to reduce bundle size
    require('@tailwindcss/forms')
  ]
}