import {defineConfig} from "vite";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";

const __dirname = fileURLToPath(new URL('.', import.meta.url));

// The venue server serves the app at /jscc-zpl-image/ (see server.ts).
// GitHub Pages serves the demo at /<repo name>/.
const PAGES_BASE = "/jscc-zpl-printer/";

export default defineConfig(({mode}) => ({
    base: mode === "demo" ? PAGES_BASE : "/jscc-zpl-image",
    build: {
        rollupOptions: {
            input: {
                main:    resolve(__dirname, "index.html"),
                editor:  resolve(__dirname, "editor.html"),
                sticker: resolve(__dirname, "sticker.html"),
            }
        }
    },
    server: {
        proxy: {
            '/print':        'http://localhost:3001',
            '/participants': 'http://localhost:3001',
            '/test-printer': 'http://localhost:3001',
            '/server-info':  'http://localhost:3001',
            '/print-qr':     'http://localhost:3001',
            '/printers':     'http://localhost:3001',
            '/status':       'http://localhost:3001',
            '/jobs':         'http://localhost:3001',
        }
    }
}));
