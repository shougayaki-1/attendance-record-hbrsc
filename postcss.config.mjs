/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    tailwindcss: {}, // ここが重要
    autoprefixer: {},
  },
};

export default config;