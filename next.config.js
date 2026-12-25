/** @type {import('next').NextConfig} */
const nextConfig = {
  // Builds de verificação (BUILD_CHECK=1 npm run build) escrevem noutra pasta,
  // para nunca corromper a cache do "next dev" que corre em paralelo na mesma pasta.
  distDir: process.env.BUILD_CHECK ? ".next-build-check" : ".next",
  env: {
    NEXT_PUBLIC_SUPABASE_URL:
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      "https://esj.visualdesignmoz.com",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzg3OTAxMDgzLCJleHAiOjIxMDMyNjEwODN9.Tb-G_3LeHG0a7c9oY7gMcF_CeEgTH4fQTrtHMEtXitQ",
    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzg3OTAxMDgzLCJleHAiOjIxMDMyNjEwODN9.Tb-G_3LeHG0a7c9oY7gMcF_CeEgTH4fQTrtHMEtXitQ",
  },
  // Imagens guardadas 7 dias no navegador; sem "immutable" porque os nomes não mudam quando a foto muda
  async headers() {
    return [
      // Obriga a HTTPS, impede outro site de meter as páginas numa moldura e o navegador de adivinhar tipos
      {
        source: "/:caminho*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/:ficheiro*.(webp|jpg|jpeg|png|svg|gif)",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
    ];
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "esj.visualdesignmoz.com",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "supabase.visualdesignmoz.com",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
};

module.exports = nextConfig;
