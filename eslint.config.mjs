import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

// O script "lint" ja chamava eslint, mas o repositorio nunca teve config:
// o eslint 9 recusava rodar. Config padrao do Next 16 (docs do pacote next).
const eslintConfig = defineConfig([
  ...nextVitals,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "design-snapshots/**"]),
]);

export default eslintConfig;
