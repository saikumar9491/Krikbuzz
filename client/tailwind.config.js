/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        arena: {
          950: '#080D19',
          900: '#0C1424',
          850: '#121C2E',
          800: '#19263B',
          750: '#1F2E47',
          700: '#26344D',
          600: '#354866'
        },
        brand: {
          DEFAULT: '#00E59B',
          400: '#34EEB1',
          500: '#00E59B',
          600: '#00C484',
          700: '#009B68'
        },
        gold: {
          DEFAULT: '#FFB547',
          300: '#FFD080',
          400: '#FFC266',
          500: '#FFB547',
          600: '#E0972C'
        },
        ivory: '#F5F7FC',
        wicket: {
          DEFAULT: '#FF5263',
          400: '#FF7583',
          500: '#FF5263',
          600: '#E0394A'
        },
        boundary: {
          DEFAULT: '#38BDF8',
          300: '#7DD3FC',
          400: '#38BDF8',
          500: '#0EA5E9',
          600: '#0284C7'
        },
        extra: {
          DEFAULT: '#22D3EE',
          400: '#22D3EE',
          500: '#06B6D4'
        }
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace']
      },
      boxShadow: {
        surface: '0 10px 30px -12px rgba(2, 6, 23, 0.65)',
        broadcast: '0 24px 60px -20px rgba(0, 0, 0, 0.78)',
        'accent-glow': '0 8px 28px -10px rgba(0, 229, 155, 0.45)'
      },
      keyframes: {
        scorePop: {
          '0%': { transform: 'scale(1)', color: '#F5F7FC' },
          '35%': { transform: 'scale(1.035)', color: '#00E59B' },
          '100%': { transform: 'scale(1)', color: '#F5F7FC' }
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
          '0%': { boxShadow: '0 0 0 0 rgba(56, 189, 248, 0.35)' },
          '100%': { boxShadow: '0 0 0 10px rgba(56, 189, 248, 0)' }
        },
        wicketPulse: {
          '0%': { boxShadow: '0 0 0 0 rgba(255, 82, 99, 0.4)' },
          '100%': { boxShadow: '0 0 0 10px rgba(255, 82, 99, 0)' }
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
