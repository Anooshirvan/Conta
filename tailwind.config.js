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
        'conta-cream': '#FDFCF8',
        'conta-coffee': '#3E2723',
        'conta-coffee-light': '#5D4037',
        'conta-gold': '#C5A065',
        'conta-gold-light': '#E6D5B8',
        'conta-sand': '#F5F1E6',
        'conta-surface': '#FFFFFF',
      }
    },
  },
  plugins: [],
}
