/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#ECFDF5',
          100: '#D1FAE5',
          500: '#009270',
          600: '#007B5E',
          700: '#00624B',
          800: '#004D3B'
        },
        ind: {
          50: '#EFF6FF',
          600: '#1D4ED8',
          700: '#1E40AF'
        },
        aus: {
          50: '#FEFCE8',
          500: '#EAB308',
          700: '#A16207'
        },
        wicket: {
          50: '#FEF2F2',
          100: '#FEE2E2',
          500: '#DC2626',
          600: '#B91C1C'
        },
        boundary: {
          50: '#EFF6FF',
          100: '#DBEAFE',
          500: '#2563EB',
          600: '#1D4ED8'
        },
        six: {
          50: '#F5F3FF',
          100: '#EDE9FE',
          500: '#7C3AED',
          600: '#6D28D9'
        },
        surface: {
          canvas: '#F4F6F8',
          card: '#FFFFFF',
          subtle: '#F8FAFC'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace']
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.05), 0 1px 1px rgba(15, 23, 42, 0.03)'
      }
    }
  },
  plugins: []
};
