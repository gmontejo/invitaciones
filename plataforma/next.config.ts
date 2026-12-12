import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Server empaquetado con lo justo: imagen chica para el Lightsail compartido.
  output: "standalone",
  poweredByHeader: false,
};

export default nextConfig;
