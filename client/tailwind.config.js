/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        pitch: {
          950: '#070b10',
          900: '#0d131a',
          850: '#121a23',
          800: '#18222e',
          700: '#243242'
        },
        turf: {
          400: '#34d399',
          500: '#10b981',
          600: '#059669'
        },
        wicket: {
          400: '#f87171',
          500: '#ef4444'
        },
        boundary: {
          400: '#fbbf24',
          500: '#f59e0b'
        },
        six: {
          400: '#a78bfa',
          500: '#8b5cf6'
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
