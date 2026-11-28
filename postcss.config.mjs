// Tailwind 4 through PostCSS: works with both Turbopack (dev) and Webpack (build; Hostinger's
// servers lack the glibc Turbopack's native bindings need).
const config = {
  plugins: { "@tailwindcss/postcss": {} },
};

export default config;
