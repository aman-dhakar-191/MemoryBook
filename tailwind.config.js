/** @type {import('tailwindcss').Config} */
// MemoryBook design tokens.
// paper  – light surfaces (album shelf, sheets on light)
// ink    – text on paper
// leather – book covers + primary actions
// brass  – foil / highlights on dark
// night  – the reading room (book view + editor chrome)
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: {
          50: '#FDFAF4',
          100: '#F8F1E4',
          200: '#EFE3CC',
          300: '#E2CFAE',
          400: '#CDB38A',
        },
        ink: {
          900: '#221A14',
          700: '#4A3B30',
          500: '#76645A',
          400: '#978677',
        },
        leather: {
          400: '#A9573A',
          500: '#8A3F22',
          600: '#6E2F18',
          700: '#55230F',
          800: '#3D190B',
        },
        brass: {
          200: '#F4E3BC',
          300: '#E9CF95',
          400: '#D9B26A',
          500: '#C1964A',
        },
        night: {
          950: '#110C09',
          900: '#18120E',
          800: '#221A14',
          700: '#2E231B',
          600: '#3D3026',
          500: '#57473A',
        },
        danger: {
          400: '#F08A73',
          500: '#D2533A',
          600: '#B23B24',
        },
      },
      fontFamily: {
        display: ['Fraunces', 'Playfair Display', 'Georgia', 'serif'],
        serif: ['Playfair Display', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      borderRadius: {
        sheet: '1.5rem',
      },
      boxShadow: {
        book: '0 1px 1px rgba(34,26,20,.08), 0 8px 16px -6px rgba(34,26,20,.25), 0 18px 36px -12px rgba(34,26,20,.35)',
        lift: '0 2px 4px rgba(34,26,20,.08), 0 22px 44px -14px rgba(34,26,20,.45)',
        float: '0 10px 30px -8px rgba(0,0,0,.55), 0 2px 6px rgba(0,0,0,.35)',
        spread: '0 30px 70px -20px rgba(0,0,0,.85), 0 10px 24px -10px rgba(0,0,0,.6)',
      },
      spacing: {
        'safe-t': 'env(safe-area-inset-top)',
        'safe-b': 'env(safe-area-inset-bottom)',
      },
      keyframes: {
        'sheet-in': { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } },
        'fade-in': { from: { opacity: 0 }, to: { opacity: 1 } },
        'pop-in': { from: { opacity: 0, transform: 'scale(.96) translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: {
        'sheet-in': 'sheet-in .28s cubic-bezier(.2,.8,.2,1)',
        'fade-in': 'fade-in .2s ease-out',
        'pop-in': 'pop-in .22s cubic-bezier(.2,.8,.2,1)',
        shimmer: 'shimmer 1.6s infinite',
      },
    },
  },
  plugins: [],
}
