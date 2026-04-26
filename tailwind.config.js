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
        'conta-cream': '#F5F7FB',
        'conta-coffee': '#0B0C10',
        'conta-coffee-light': '#334155',
        'conta-gold': '#6EF7B7',
        'conta-gold-light': '#CFFBE7',
        'conta-sand': '#EAF0F7',
        'conta-surface': '#FFFFFF',
        'conta-primary': '#6EF7B7',
        'conta-secondary': '#1F2937',
        'conta-tertiary': '#D97706',
        'conta-neutral': '#0B0C10',
      }
    },
  },
  plugins: [],
}
