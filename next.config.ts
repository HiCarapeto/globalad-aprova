import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Gera .next/standalone: servidor mínimo para a imagem Docker.
  output: "standalone",
  poweredByHeader: false,
};

export default nextConfig;
