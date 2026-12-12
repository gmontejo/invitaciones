import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

/**
 * Flat config nativo. Desde Next 16, `eslint-config-next` ya viene en este
 * formato, así que pasarlo por FlatCompat rompe la carga del plugin de React.
 */
const eslintConfig = [
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "drizzle/**",
    ],
  },
  ...coreWebVitals,
  ...typescript,
  {
    rules: {
      // Las imágenes subidas ya se normalizan con sharp al guardarse y se
      // sirven desde nuestro propio volumen, así que <img> es deliberado.
      "@next/next/no-img-element": "off",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
];

export default eslintConfig;
