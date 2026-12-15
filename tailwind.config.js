/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#eef4ff',
          100: '#dce7fd',
          200: '#c3d5fc',
          300: '#9bb8fa',
          400: '#6a8ff7',
          500: '#3f66f0',
          600: '#2447e0',
          700: '#1d39b4',
          800: '#1e3291',
          900: '#1f2f5e',
        },
        sunny: {
          DEFAULT: '#ffc929',
          soft: '#ffe9a8',
        },
        cobalt: {
          DEFAULT: '#2447e0',
          dark: '#1d39b4',
        },
        bubblegum: {
          DEFAULT: '#f7739d',
          soft: '#ffd3e2',
        },
        mint: {
          DEFAULT: '#2ec4a6',
          soft: '#c9f4ea',
        },
        cream: {
          DEFAULT: '#fff7e0',
          dark: '#f5f2ee',
        },
        ink: {
          DEFAULT: '#161d38',
          soft: '#3c4568',
          faint: '#6b7392',
        },
      },
      fontFamily: {
        sans: ['Nunito', 'system-ui', 'sans-serif'],
        display: ['"Bricolage Grotesque"', 'Nunito', 'sans-serif'],
      },
      boxShadow: {
        card: '4px 4px 0 0 #161d38',
        'card-hover': '6px 6px 0 0 #161d38',
        pop: '2px 2px 0 0 #161d38',
        soft: '0 1px 2px rgba(22, 29, 56, 0.04), 0 8px 24px -12px rgba(22, 29, 56, 0.18)',
        glow: '0 0 0 4px rgba(36, 71, 224, 0.12)',
        inset: 'inset 0 1px 0 rgba(255, 255, 255, 0.6)',
      },
      transitionTimingFunction: {
        spring: 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pageIn: {
          '0%': { opacity: '0', transform: 'translateY(8px) scale(0.995)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.96)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        floatSlow: {
          '0%, 100%': { transform: 'translate3d(0, 0, 0) scale(1)' },
          '50%': { transform: 'translate3d(0, -18px, 0) scale(1.04)' },
        },
        aurora: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        sheen: {
          '0%': { transform: 'translateX(-120%) skewX(-12deg)' },
          '60%, 100%': { transform: 'translateX(220%) skewX(-12deg)' },
        },
        riseIn: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        popIn: {
          '0%': { opacity: '0', transform: 'scale(0.9) rotate(-2deg)' },
          '70%': { opacity: '1', transform: 'scale(1.02) rotate(0.5deg)' },
          '100%': { opacity: '1', transform: 'scale(1) rotate(0deg)' },
        },
        pulseRing: {
          '0%': { transform: 'scale(0.85)', opacity: '0.7' },
          '80%, 100%': { transform: 'scale(1.6)', opacity: '0' },
        },
        spinSlow: {
          to: { transform: 'rotate(360deg)' },
        },
        shakeX: {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%, 60%': { transform: 'translateX(-5px)' },
          '40%, 80%': { transform: 'translateX(5px)' },
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'slide-up': 'slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'page-in': 'pageIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'scale-in': 'scaleIn 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        float: 'float 6s ease-in-out infinite',
        'float-slow': 'floatSlow 9s ease-in-out infinite',
        aurora: 'aurora 18s ease-in-out infinite',
        shimmer: 'shimmer 1.6s infinite',
        sheen: 'sheen 3.2s ease-in-out infinite',
        'rise-in': 'riseIn 0.5s cubic-bezier(0.16, 1, 0.3, 1) backwards',
        'pop-in': 'popIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'pulse-ring': 'pulseRing 2.4s cubic-bezier(0.16, 1, 0.3, 1) infinite',
        'spin-slow': 'spinSlow 22s linear infinite',
        'shake-x': 'shakeX 0.4s ease-in-out',
      },
    },
  },
  plugins: [],
}
