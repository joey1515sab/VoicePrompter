import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import fs from 'fs'
import path from 'path'

// Dynamically gather all generated blog HTML files
const blogDir = path.resolve(__dirname, 'blog');
const blogInputs: Record<string, string> = {};
if (fs.existsSync(blogDir)) {
    const blogFiles = fs.readdirSync(blogDir).filter(f => f.endsWith('.html') && f !== 'index.html');
    blogFiles.forEach((file, index) => {
        blogInputs[`blog_article${index + 1}`] = `blog/${file}`;
    });
}

// Dynamically gather all generated use-case HTML files
const macDir = path.resolve(__dirname, 'mac');
const useCaseInputs: Record<string, string> = {};
if (fs.existsSync(macDir)) {
    const folders = fs.readdirSync(macDir).filter(f => fs.statSync(path.join(macDir, f)).isDirectory());
    folders.forEach(folder => {
        useCaseInputs[`usecase_${folder}`] = `mac/${folder}/index.html`;
    });
}

const base = process.env.VOICEPROMPTER_BASE || '/';

export default defineConfig({
    base,
    appType: 'mpa',
    plugins: [
        VitePWA({
            registerType: 'autoUpdate',
            workbox: {
                ...(base !== '/' && {
                    navigateFallback: `${base}app/index.html`,
                    navigateFallbackAllowlist: [new RegExp(`^${base}app(?:/|$)`)],
                }),
                navigateFallbackDenylist: [/^\/mac/, /^\/ios/, /^\/ipad/, /^\/android/, /^\/web/, /^\/about/, /^\/blog/, /^\/changelog/, /^\/support/]
            },
            includeAssets: ['favicon.ico', 'apple-touch-icon.png'],
            manifest: {
                name: 'VoicePrompter',
                lang: 'pt-BR',
                short_name: 'VoicePrompter',
                description: 'Teleprompter com câmera frontal e rolagem por voz',
                theme_color: '#000000',
                background_color: '#000000',
                display: 'standalone',
                start_url: `${base}app/`,
                scope: `${base}app/`,
                icons: [
                    {
                        src: 'pwa-192x192.png',
                        sizes: '192x192',
                        type: 'image/png'
                    },
                    {
                        src: 'pwa-512x512.png',
                        sizes: '512x512',
                        type: 'image/png'
                    }
                ]
            }
        })
    ],
    build: {
        rollupOptions: {
            input: {
                hub: 'index.html',
                support: 'support/index.html',
                app: 'app/index.html',
                about: 'about.html',
                privacy: 'privacy.html',
                terms: 'terms.html',
                changelog: 'changelog.html',
                blog: 'blog/index.html',
                mac: 'mac/index.html',
                ios: 'ios/index.html',
                ipad: 'ipad/index.html',
                android: 'android/index.html',
                web: 'web/index.html',
                ...blogInputs,
                ...useCaseInputs
            }
        }
    }
})
