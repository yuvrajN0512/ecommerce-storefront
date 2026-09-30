import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const apiTarget = process.env.YUVII_API_PROXY_TARGET || "http://127.0.0.1:8000";
// Where Firebase's hosted sign-in handler actually lives. Only the path is
// borrowed; the project is still the one in the .env config.
const firebaseHandler =
  process.env.VITE_FIREBASE_HANDLER || "https://d-ecomm-de12a.firebaseapp.com";

export default defineConfig({
  build: {
    outDir: "dist/client",
  },
  optimizeDeps: {
    include: ["react", "react-dom/client"],
  },
  server: {
    host: "0.0.0.0",
    allowedHosts: ["terminal.local"],
    proxy: {
      "/api": { target: apiTarget, changeOrigin: true },
      "/admin": { target: apiTarget, changeOrigin: true },
      "/media": { target: apiTarget, changeOrigin: true },
      // Firebase's sign-in handler, served from our own origin.
      //
      // Left on <project>.firebaseapp.com it is third-party to this page, and
      // browser storage partitioning stops it handing the result back: the popup
      // never posts its message and getRedirectResult never settles, so sign-in
      // hangs with no error at all. Proxying makes it same-origin, which is
      // Firebase's own recommendation for this. VITE_FIREBASE_AUTH_DOMAIN is
      // then this host rather than firebaseapp.com.
      "/__/auth": { target: firebaseHandler, changeOrigin: true, secure: true },
      "/__/firebase": { target: firebaseHandler, changeOrigin: true, secure: true },
    },
    warmup: {
      clientFiles: ["./src/main.jsx"],
    },
  },
  preview: {
    proxy: {
      "/api": { target: apiTarget, changeOrigin: true },
      "/admin": { target: apiTarget, changeOrigin: true },
      "/media": { target: apiTarget, changeOrigin: true },
    },
  },
  plugins: [react()],
});
