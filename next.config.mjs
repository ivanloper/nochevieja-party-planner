/** Exportación estática: funciona en cualquier alojamiento con HTTPS y entera sin conexión. */
export default {
  output: 'export',
  distDir: process.env.OUT_DIR ?? 'out',
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  devIndicators: false,
}
