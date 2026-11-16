/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    colors: {
      // Slate colors
      'slate': {
        '50': '#f8fafc',
        '100': '#f1f5f9',
        '200': '#e2e8f0',
        '300': '#cbd5e1',
        '400': '#94a3b8',
        '500': '#64748b',
        '600': '#475569',
        '700': '#334155',
        '800': '#1e293b',
        '900': '#0f172a',
        '950': '#020617',
      },
      'blue': {
        '800': '#1e40af',
        '900': '#1e3a8a',
        '950': '#172554',
      },
      'teal': {
        DEFAULT: '#0D9488',
      },
      'red': {
        '400': '#f87171',
      },
      'green': {
        '500': '#10b981',
      },
      'transparent': 'transparent',
      'black': '#000000',
      'white': '#ffffff',
    },
    fontFamily: {
      sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      mono: ['Fira Code', 'monospace'],
    },
    extend: {
      colors: {
        primary: '#1E40AF',
        secondary: '#0D9488',
        'bg-dark': '#0F172A',
        'bg-light': '#1E293B',
        'text-light': '#F1F5F9',
        'text-dark': '#0F172A',
        'border-color': '#334155',
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '16px',
        lg: '24px',
        xl: '32px',
        '2xl': '48px',
        '3xl': '64px',
        '4xl': '96px',
      },
      fontSize: {
        xs: ['12px', { lineHeight: '18px', fontWeight: '500' }],
        sm: ['14px', { lineHeight: '21px', fontWeight: '500' }],
        base: ['16px', { lineHeight: '26px', fontWeight: '400' }],
        lg: ['18px', { lineHeight: '28px', fontWeight: '400' }],
        xl: ['20px', { lineHeight: '28px', fontWeight: '600' }],
        '2xl': ['28px', { lineHeight: '38px', fontWeight: '600' }],
        '3xl': ['42px', { lineHeight: '53px', fontWeight: '700' }],
        '4xl': ['56px', { lineHeight: '67px', fontWeight: '700' }],
      },
      boxShadow: {
        'sm': '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
        'md': '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
        'lg': '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
        'xl': '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
        '2xl': '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
      },
      borderRadius: {
        'sm': '4px',
        'md': '6px',
        'lg': '8px',
        'xl': '12px',
      },
      transitionDuration: {
        'quick': '150ms',
        'base': '200ms',
        'slow': '300ms',
      },
    },
  },
  plugins: [],
}
