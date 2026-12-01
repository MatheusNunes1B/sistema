import { defineConfig, loadEnv } from "vite";
import handler from "./api/clinica.js";
export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return {
    server: {
      host: "127.0.0.1",
      fs: {
        deny: [
          ".env",
          ".env.*",
          "*.{crt,pem}",
          "**/.git/**",
          "**/.privado/**",
          "**/.vercel/**",
          "**/contas.json",
        ],
      },
    },
    plugins: [
      {
        name: "api-local",
        configureServer(server) {
          server.middlewares.use("/api/clinica", (req, res) =>
            handler(req, res),
          );
        },
      },
    ],
  };
});
