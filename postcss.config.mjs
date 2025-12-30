/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    '@tailwindcss/postcss': {},  // <--- こう書き換える
    autoprefixer: {},
  },
};

export default config;