/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        pitch: {
          950: '#0B1120',
          900: '#111827',
          850: '#151E2E',
          800: '#1E293B',
          700: '#2A3649',
          600: '#3B4961'
        },
        turf: {
          300: '#86EFAC',
          400: '#4ADE80',
          500: '#22C55E',
          600: '#16A34A'
        },
        wicket: {
          300: '#FCA5A5',
          400: '#F87171',
          500: '#EF4444'
        },
        boundary: {
          300: '#93C5FD',
          400: '#60A5FA',
          500: '#3B82F6'
        },
        six: {
          300: '#C4B5FD',
          400: '#A78BFA',
          500: '#8B5CF6'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace']
      }
    }
  },
  plugins: []
};
