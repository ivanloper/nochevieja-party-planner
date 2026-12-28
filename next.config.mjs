/** Exportación estática: funciona en cualquier alojamiento con HTTPS y entera sin conexión. */
export default {
  output: 'export',
  // Solo la demo de GitHub Pages se sirve desde una subcarpeta
  basePath: process.env.BASE_PATH ?? '',
  distDir: process.env.OUT_DIR ?? 'out',
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  devIndicators: false,
}
