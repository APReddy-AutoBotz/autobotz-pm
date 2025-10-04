/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx}",
    "./.storybook/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // AutoBotZ Brand Colors
        'autobot-navy': '#1B365D',
        'robot-orange': '#FF8C42',
        'electric-blue': '#4A90E2',
        'golden-spark': '#FFD700',
        'silver-chrome': '#B8BCC8',
        'dark-navy': '#0F1B2E',
        'light-orange': '#FFB366',
        'deep-blue': '#2C3E50',
        'process-green': '#27AE60',
        'mechanical-gray': '#5D6D7E',
        'innovation-purple': '#8E44AD',
        'future-silver': '#95A5A6',
        'electric-cyan': '#00D4FF',
        
        // Document type colors
        'pdd-primary': '#FF8C42',
        'pdd-secondary': '#5D6D7E',
        'pdd-accent': '#27AE60',
        'brd-primary': '#4A90E2',
        'brd-secondary': '#2C3E50',
        'brd-accent': '#28A745',
        'prd-primary': '#8E44AD',
        'prd-secondary': '#95A5A6',
        'prd-accent': '#00D4FF',
        
        // Status colors
        'success-green': '#28A745',
        'warning-amber': '#F39C12',
        'danger-red': '#E74C3C',
        'info-blue': '#17A2B8',
        
        // Neutral colors
        'warm-white': '#FEFEFE',
        'cool-white': '#F8F9FA',
        'tech-white': '#FDFDFD',
        'soft-gray': '#ECF0F1',
        
        // Dark mode colors
        'dark-bg': '#0F1419',
        'dark-surface': '#1A1F2E',
        'dark-surface-hover': '#252A3A',
        'dark-text': '#E2E8F0',
        'dark-text-secondary': '#94A3B8',
        'dark-border': '#334155',
      },
      
      // Custom gradients
      backgroundImage: {
        'autobot-gradient': 'linear-gradient(135deg, #1B365D 0%, #FF8C42 100%)',
        'pm-gradient': 'linear-gradient(135deg, #1B365D 0%, #FF8C42 100%)',
        'ba-gradient': 'linear-gradient(135deg, #4A90E2 0%, #FFD700 100%)',
        'pa-gradient': 'linear-gradient(135deg, #27AE60 0%, #FF8C42 100%)',
        'sa-gradient': 'linear-gradient(135deg, #8E44AD 0%, #95A5A6 100%)',
        'pdd-gradient': 'linear-gradient(135deg, #FF8C42 0%, #FFB366 100%)',
        'brd-gradient': 'linear-gradient(135deg, #4A90E2 0%, #17A2B8 100%)',
        'prd-gradient': 'linear-gradient(135deg, #8E44AD 0%, #00D4FF 100%)',
        'holographic': 'linear-gradient(45deg, #4A90E2, #8E44AD, #FF8C42, #4A90E2)',
        'kanban-todo': 'linear-gradient(135deg, #FF8C42 0%, #FFB366 100%)',
      },
      
      // Custom animations
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'glow': 'glow 2s ease-in-out infinite',
        'shake': 'shake 0.5s ease-in-out',
        'slide-in-right': 'slideInRight 0.3s ease-out',
        'slide-in-left': 'slideInLeft 0.3s ease-out',
        'fade-in-scale': 'fadeInScale 0.3s ease-out',
        'gradient-sweep': 'gradientSweep 2s linear infinite',
        'celebration': 'celebration 0.6s ease-out',
        'holographic': 'holographic 3s ease-in-out infinite',
        'typing': 'typing 1.4s ease-in-out infinite',
        'progress-fill': 'progressFill 1s ease-out forwards',
      },
      
      // Custom keyframes
      keyframes: {
        glow: {
          '0%, 100%': { boxShadow: '0 0 5px currentColor' },
          '50%': { boxShadow: '0 0 20px currentColor, 0 0 30px currentColor' },
        },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '10%, 30%, 50%, 70%, 90%': { transform: 'translateX(-2px)' },
          '20%, 40%, 60%, 80%': { transform: 'translateX(2px)' },
        },
        slideInRight: {
          from: { transform: 'translateX(100%)' },
          to: { transform: 'translateX(0)' },
        },
        slideInLeft: {
          from: { transform: 'translateX(-100%)' },
          to: { transform: 'translateX(0)' },
        },
        fadeInScale: {
          from: { opacity: '0', transform: 'scale(0.95)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        gradientSweep: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        celebration: {
          '0%': { transform: 'scale(1)' },
          '25%': { transform: 'scale(1.1) rotate(5deg)' },
          '50%': { transform: 'scale(1.05) rotate(-5deg)' },
          '75%': { transform: 'scale(1.1) rotate(3deg)' },
          '100%': { transform: 'scale(1) rotate(0deg)' },
        },
        holographic: {
          '0%': { 
            backgroundPosition: '0% 50%',
            filter: 'hue-rotate(0deg)',
          },
          '50%': { 
            backgroundPosition: '100% 50%',
            filter: 'hue-rotate(180deg)',
          },
          '100%': { 
            backgroundPosition: '0% 50%',
            filter: 'hue-rotate(360deg)',
          },
        },
        typing: {
          '0%, 60%, 100%': { transform: 'translateY(0)' },
          '30%': { transform: 'translateY(-10px)' },
        },
        progressFill: {
          from: { width: '0%' },
          to: { width: 'var(--progress-width, 100%)' },
        },
      },
      
      // Custom spacing for consistent design
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '128': '32rem',
      },
      
      // Custom shadows
      boxShadow: {
        'glow-sm': '0 0 5px currentColor',
        'glow': '0 0 10px currentColor',
        'glow-lg': '0 0 20px currentColor',
        'autobot': '0 4px 14px 0 rgba(27, 54, 93, 0.15)',
        'orange': '0 4px 14px 0 rgba(255, 140, 66, 0.15)',
        'blue': '0 4px 14px 0 rgba(74, 144, 226, 0.15)',
        'purple': '0 4px 14px 0 rgba(142, 68, 173, 0.15)',
      },
      
      // Custom border radius
      borderRadius: {
        'xl': '1rem',
        '2xl': '1.5rem',
        '3xl': '2rem',
      },
      
      // Custom font sizes
      fontSize: {
        '2xs': ['0.625rem', { lineHeight: '0.75rem' }],
      },
    },
  },
  plugins: [
    // Custom plugin for theme variants
    function({ addVariant }) {
      addVariant('theme-pm', '.theme-pm &');
      addVariant('theme-ba', '.theme-ba &');
      addVariant('theme-pa', '.theme-pa &');
      addVariant('theme-sa', '.theme-sa &');
      addVariant('high-contrast', '.high-contrast &');
      addVariant('color-blind', '.color-blind &');
      addVariant('reduced-motion', '.reduced-motion &');
    },
  ],
};