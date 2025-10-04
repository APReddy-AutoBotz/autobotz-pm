import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      // Resolve workspace packages to their source files
      '@autobotz-pm/types': path.resolve(__dirname, '../../packages/types/src'),
      '@autobotz-pm/types/user': path.resolve(__dirname, '../../packages/types/src/user'),
      '@autobotz-pm/ui': path.resolve(__dirname, '../../packages/ui/src'),
      '@autobotz-pm/db': path.resolve(__dirname, '../../packages/db/src'),
    },
    // Ensure single React version in optimization
    dedupe: ['react', 'react-dom'],
  },
  server: {
    port: 5179,
    host: true, // Allow external connections for LAN access
    // Windows-specific optimizations
    watch: {
      usePolling: process.platform === 'win32' ? false : undefined,
      interval: process.platform === 'win32' ? 1000 : undefined,
    },
    proxy: {
      '/api': {
        target: process.env.VITE_API_TARGET || 'http://localhost:3002',
        changeOrigin: true,
        secure: false,
        timeout: 30000, // 30 second timeout for AI operations
        // keep the /api prefix as-is for seamless routing
        configure: (proxy, _options) => {
          proxy.on('error', (err, req, res) => {
            console.log('🔧 Proxy error (API server may be down):', err.message);
            console.log('   Request:', req.method, req.url);
            console.log('   💡 Tip: Start API server with "pnpm dev:api" or enable DEMO_MODE');
            
            // Windows-specific error handling
            if (process.platform === 'win32' && err.code === 'ECONNREFUSED') {
              console.log('   🪟 Windows: Check if Windows Defender is blocking the connection');
              console.log('   🪟 Windows: Try running as administrator if needed');
            }
            
            // Graceful fallback - don't crash the dev server
            if (!res.headersSent) {
              res.writeHead(503, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({
                error: 'API_SERVER_UNAVAILABLE',
                message: 'API server is not running. Start it with "pnpm dev:api" or enable DEMO_MODE.',
                timestamp: new Date().toISOString(),
                platform: process.platform
              }));
            }
          });
          
          proxy.on('proxyReq', (proxyReq, req, _res) => {
            // Add helpful headers for development
            proxyReq.setHeader('X-Forwarded-Host', req.headers.host || 'localhost:5179');
            proxyReq.setHeader('X-Development-Mode', 'true');
            proxyReq.setHeader('X-Platform', process.platform);
            
            if (process.env.VITE_DEBUG_PROXY === 'true') {
              console.log('🔧 Proxying request:', req.method, req.url, '→', proxyReq.getHeader('host'));
            }
          });
          
          proxy.on('proxyRes', (proxyRes, req, _res) => {
            if (process.env.VITE_DEBUG_PROXY === 'true') {
              console.log('✅ Proxy response:', req.method, req.url, '→', proxyRes.statusCode);
            }
          });
        }
      }
    },
    // Enhanced CORS for development with Windows localhost variants
    cors: {
      origin: [
        'http://localhost:5179', 
        'http://127.0.0.1:5179', 
        'http://0.0.0.0:5179',
        /^http:\/\/192\.168\.\d+\.\d+:5179$/,
        /^http:\/\/10\.\d+\.\d+\.\d+:5179$/,
        /^http:\/\/172\.(1[6-9]|2\d|3[01])\.\d+\.\d+:5179$/
      ],
      credentials: true
    }
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    // Performance optimization: Enhanced bundle splitting
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          // Vendor chunk for stable dependencies
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom') || id.includes('react-router')) {
              return 'vendor-react';
            }
            if (id.includes('recharts') || id.includes('d3-')) {
              return 'vendor-charts';
            }
            if (id.includes('react-beautiful-dnd')) {
              return 'vendor-dnd';
            }
            if (id.includes('react-markdown') || id.includes('remark') || id.includes('rehype')) {
              return 'vendor-markdown';
            }
            if (id.includes('axios') || id.includes('date-fns') || id.includes('clsx')) {
              return 'vendor-utils';
            }
            return 'vendor-other';
          }
          
          // UI library chunk
          if (id.includes('@autobotz-pm/ui')) {
            return 'ui-library';
          }
          
          // Page-based code splitting
          if (id.includes('/pages/')) {
            if (id.includes('auth/') || id.includes('Login') || id.includes('Register')) {
              return 'pages-auth';
            }
            if (id.includes('admin/') || id.includes('Admin')) {
              return 'pages-admin';
            }
            if (id.includes('reports/') || id.includes('Reports') || id.includes('Analytics')) {
              return 'pages-reports';
            }
            if (id.includes('docs/') || id.includes('Document')) {
              return 'pages-docs';
            }
            if (id.includes('flows/') || id.includes('Flow')) {
              return 'pages-flows';
            }
            return 'pages-core';
          }
          
          // Component-based splitting
          if (id.includes('/components/ui/')) {
            return 'components-ui';
          }
          if (id.includes('/components/layout/')) {
            return 'components-layout';
          }
          
          // Default chunk for everything else
          return undefined;
        },
        // Optimize chunk file names for better caching
        chunkFileNames: (chunkInfo) => {
          const name = chunkInfo.name || 'chunk';
          return `assets/js/${name}-[hash].js`;
        },
        assetFileNames: (assetInfo) => {
          const info = assetInfo.name?.split('.') || [];
          const ext = info[info.length - 1];
          if (/png|jpe?g|svg|gif|tiff|bmp|ico/i.test(ext || '')) {
            return `assets/images/[name]-[hash][extname]`;
          }
          if (/css/i.test(ext || '')) {
            return `assets/styles/[name]-[hash][extname]`;
          }
          if (/woff2?|ttf|eot/i.test(ext || '')) {
            return `assets/fonts/[name]-[hash][extname]`;
          }
          return `assets/[name]-[hash][extname]`;
        }
      }
    },
    // Optimize CSS - Enhanced settings
    cssCodeSplit: true,
    cssMinify: true,
    // Performance: Reduce chunk size warning limit to enforce smaller bundles
    chunkSizeWarningLimit: 500,
    // Enhanced minification
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: process.env.NODE_ENV === 'production',
        drop_debugger: true,
        pure_funcs: ['console.log', 'console.info', 'console.debug'],
        passes: 2,
      },
      mangle: {
        safari10: true,
      },
      format: {
        comments: false,
      },
    },
    // Performance: Target modern browsers for smaller bundles
    target: ['es2020', 'chrome80', 'firefox78', 'safari14'],
  },
  // Enhanced dependency optimization
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-router-dom',
      'react-hook-form',
      'axios',
      'clsx',
      'tailwind-merge'
    ],
    exclude: [
      // Exclude local workspace packages from pre-bundling
      '@autobotz-pm/ui',
      '@autobotz-pm/types',
      '@autobotz-pm/db',
      // Lazy load heavy dependencies
      'recharts',
      'react-beautiful-dnd',
      'react-markdown',
      'date-fns',
    ],
    // Performance: Enable esbuild for faster builds
    esbuildOptions: {
      target: 'es2020',
    },
  },
  // Performance: Enable experimental features
  experimental: {
    renderBuiltUrl(filename, { hostType }) {
      if (hostType === 'js') {
        return { js: `/${filename}` };
      }
      return { relative: true };
    },
  },
});