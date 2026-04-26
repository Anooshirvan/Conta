/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./index.tsx",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'conta-cream': '#0B0C10',
        'conta-coffee': '#E6ECF3',
        'conta-coffee-light': '#9AA5B1',
        'conta-gold': '#6EF7B7',
        'conta-gold-light': '#1F2937',
        'conta-sand': '#111827',
        'conta-surface': '#151A21',
        'conta-primary': '#6EF7B7',
        'conta-secondary': '#1F2937',
        'conta-tertiary': '#D97706',
        'conta-neutral': '#0B0C10',
      }
    },
  },
  plugins: [],
}
