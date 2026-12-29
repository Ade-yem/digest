import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [react(), tailwindcss(),
  VitePWA({
    registerType: "autoUpdate",
    strategies: "injectManifest",
    srcDir: "src",
    filename: "sw.ts",
    injectManifest: {
      injectionPoint: "self.__WB_MANIFEST",
    },
    devOptions: {
      enabled: true,
      type: "module"
    },
    manifest: {
      name: "Updater — Daily Digest",
      short_name: "Updater",
      description: "Your inbox, distilled into one morning read.",
      theme_color: "#0037B0",
      background_color: "#f7f7f6",
      display: "standalone",
      start_url: "/digest/today",
      icons: [
        {
          src: "/logo.png",
          sizes: "any",
          type: "image/png",
          purpose: "any",
        },
      ],
    },
  })
  ],
});
