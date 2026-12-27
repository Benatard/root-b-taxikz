/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#4A6CF7',
          light: '#7C93FF',
          dark: '#3B5BDB',
        },
        black: '#0B0E13',
        dark: '#1D2430',
        body: '#788293',
        'body-dark': '#A3ABBD',
        'gray-dark': '#232A36',
        gray2: '#F7F8FA',
        stroke: '#E4E7EC',
        success: '#12B76A',
        warning: '#F79009',
        danger: '#F04438',
        info: '#0BA5EC',
      },
      boxShadow: {
        // Style « console » : surfaces plates, la profondeur vient des bordures.
        card: '0 1px 0 rgba(11,14,19,0.02)',
        'card-hover': '0 12px 32px rgba(11,14,19,0.10)',
        btn: '0 0 0 1px rgba(74,108,247,0.35), 0 0 18px rgba(74,108,247,0.25)',
        glow: '0 0 0 1px rgba(74,108,247,0.45), 0 0 32px rgba(74,108,247,0.18)',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
}
