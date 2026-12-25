/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        arena: {
          950: '#F1F5F9',
          900: '#F8FAFC',
          850: '#FFFFFF',
          800: '#F1F5F9',
          750: '#E2E8F0',
          700: '#E2E8F0',
          600: '#CBD5E1'
        },
        brand: {
          DEFAULT: '#047857',
          400: '#059669',
          500: '#047857',
          600: '#065F46',
          700: '#064E3B'
        },
        gold: {
          DEFAULT: '#D97706',
          300: '#B45309',
          400: '#D97706',
          500: '#F59E0B',
          600: '#B45309'
        },
        ivory: '#0F172A',
        wicket: {
          DEFAULT: '#DC2626',
          400: '#EF4444',
          500: '#DC2626',
          600: '#B91C1C'
        },
        boundary: {
          DEFAULT: '#2563EB',
          300: '#1D4ED8',
          400: '#2563EB',
          500: '#2563EB',
          600: '#1D4ED8'
        },
        extra: {
          DEFAULT: '#0891B2',
          400: '#0891B2',
          500: '#0E7490'
        }
      },
      fontFamily: {
        display: ['"Barlow Condensed"', 'Poppins', 'system-ui', 'sans-serif'],
        sans: ['Poppins', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace']
      },
      boxShadow: {
        surface: '0 1px 3px rgba(15, 23, 42, 0.07), 0 1px 2px rgba(15, 23, 42, 0.04)',
        broadcast: '0 10px 30px -12px rgba(15, 23, 42, 0.14)',
        'accent-glow': '0 6px 20px -6px rgba(4, 120, 87, 0.35)'
      },
      keyframes: {
        scorePop: {
          '0%': { transform: 'scale(1)' },
          '35%': { transform: 'scale(1.035)', color: '#047857' },
          '100%': { transform: 'scale(1)' }
        },
        ballIn: {
          '0%': { opacity: '0', transform: 'translateY(-6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' }
        },
        highlightPulse: {
          '0%': { boxShadow: '0 0 0 0 rgba(37, 99, 235, 0.3)' },
          '100%': { boxShadow: '0 0 0 10px rgba(37, 99, 235, 0)' }
        },
        wicketPulse: {
          '0%': { boxShadow: '0 0 0 0 rgba(220, 38, 38, 0.35)' },
          '100%': { boxShadow: '0 0 0 10px rgba(220, 38, 38, 0)' }
        }
      },
      animation: {
        'score-pop': 'scorePop 520ms cubic-bezier(0.22, 1, 0.36, 1)',
        'ball-in': 'ballIn 320ms cubic-bezier(0.22, 1, 0.36, 1)',
        'fade-in': 'fadeIn 220ms ease-out',
        'highlight-pulse': 'highlightPulse 900ms ease-out',
        'wicket-pulse': 'wicketPulse 900ms ease-out'
      }
    }
  },
  plugins: []
};
