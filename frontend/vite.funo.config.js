// Local-only FUNO proxy; inherits all existing website configuration.
import { defineConfig, mergeConfig } from 'vite';
import original from './vite.config.js';
export default defineConfig(async (env) => {
  const base = await (typeof original === 'function' ? original(env) : original);
  return mergeConfig(base, {server:{host:'127.0.0.1',strictPort:true,proxy:{
    '^/funo-api/chat$':{
      target:'http://127.0.0.1:8001',changeOrigin:true,timeout:70000,proxyTimeout:70000,
      rewrite:()=>'/chat',configure:(proxy)=>proxy.on('proxyReq',req=>{req.removeHeader('cookie');req.removeHeader('authorization');})
    }
  }}});
});
