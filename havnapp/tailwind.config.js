/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#0a1628',
          light: '#0f2040',
          border: '#1e3a5f',
        },
        gold: {
          DEFAULT: '#d4a843',
          light: '#e8c060',
          muted: '#8a6c2a',
        },
        teal: {
          DEFAULT: '#0e7c7b',
          light: '#14a8a7',
          muted: '#0a5c5b',
        },
        ocean: {
          DEFAULT: '#1a64b4',
          light: '#2a7fd4',
          dark: '#0f3d6e',
        },
      },
      fontFamily: {
        mono: ['"IBM Plex Mono"', 'monospace'],
        serif: ['"Playfair Display"', 'serif'],
      },
    },
  },
  plugins: [],
}
