/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        arena: {
          950: '#F1F5FF',
          900: '#F8FAFF',
          850: '#FFFFFF',
          800: '#F1F5FF',
          750: '#DCE4F2',
          700: '#DCE4F2',
          600: '#CBD5E1'
        },
        brand: {
          DEFAULT: '#007BFF',
          400: '#009DFF',
          500: '#007BFF',
          600: '#0047D9',
          700: '#111D48'
        },
        gold: {
          DEFAULT: '#FFB800',
          300: '#FFD600',
          400: '#FFB800',
          500: '#FFB800',
          600: '#E59400'
        },
        ivory: '#111D48',
        wicket: {
          DEFAULT: '#EF233C',
          400: '#EF233C',
          500: '#EF233C',
          600: '#D90429'
        },
        boundary: {
          DEFAULT: '#007BFF',
          300: '#009DFF',
          400: '#007BFF',
          500: '#007BFF',
          600: '#0047D9'
        },
        extra: {
          DEFAULT: '#B517E8',
          400: '#B517E8',
          500: '#6517C9'
        }
      },
      fontFamily: {
        display: ['"Barlow Condensed"', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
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
