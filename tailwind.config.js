/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        // Light mode matte studio surfaces
        chalk: {
          50: '#faf9f6',
          100: '#f4f3ef',
          200: '#eae7df',
          300: '#dcd8cd'
        },
        // Dark mode matte iron carbon surfaces
        carbon: {
          950: '#0d0e10',
          900: '#15171b',
          850: '#1b1e24',
          800: '#23272f',
          700: '#2f343f'
        },
        ink: {
          900: '#141413',
          700: '#3c3a35',
          500: '#615e56'
        },
        // Mature PT accent: Terracotta / Burnt Orange
        terracotta: {
          50: '#fff5f0',
          100: '#ffe6d9',
          400: '#f97316',
          500: '#ea580c',
          600: '#c2410c',
          700: '#9a3412'
        }
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Barlow Condensed"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif']
      }
    }
  },
  plugins: []
};
