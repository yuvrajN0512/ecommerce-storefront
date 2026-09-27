import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
 plugins:[react()],
 build:{outDir:'dist/client'},
 preview:{host:'127.0.0.1',port:4181,proxy:{'/api':{target:'http://127.0.0.1:8002',changeOrigin:true}}},
});
