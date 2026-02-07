/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#fef3e2',
          100: '#fde4b9',
          200: '#fcd38b',
          300: '#fbc15d',
          400: '#fab339',
          500: '#f9a825',  // Main orange/fuel color
          600: '#f59100',
          700: '#ef6c00',
          800: '#e65100',
          900: '#d84315',
        }
      }
    },
  },
  plugins: [],
}
