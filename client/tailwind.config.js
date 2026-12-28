/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          900: '#0b1020',
          800: '#111733',
          700: '#1b2447',
        },
        // Sitio público: colores tomados del escudo del batallón.
        petrol: {
          300: '#8cc4dd',
          600: '#0a6189',
          900: '#003a54',
          950: '#04293b',
        },
        sol: '#ffed00',
        rojo: '#e31e24',
        rio: '#7690c9',
        monte: '#009846',
        papel: '#f4f7f9',
        noche: {
          700: '#1f4559',
          900: '#07283a',
          950: '#031a27',
        },
      },
      // Más grande que lo habitual: muchas personas mayores usan el sitio.
      fontSize: {
        xs: ['0.875rem', '1.25rem'],
        sm: ['1rem', '1.5rem'],
        base: ['1.125rem', '1.75rem'],
        lg: ['1.25rem', '1.875rem'],
      },
      fontFamily: {
        sans: ['Archivo', 'system-ui', 'sans-serif'],
        display: ['Archivo', 'system-ui', 'sans-serif'],
        serif: ['Bitter', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
