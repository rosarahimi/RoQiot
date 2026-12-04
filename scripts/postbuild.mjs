// SPA fallback for GitHub Pages + sitemap/robots with the configured site URL
import { copyFileSync, writeFileSync } from 'node:fs'
copyFileSync('dist/index.html', 'dist/404.html')
const site = (process.env.VITE_SITE_URL ?? 'https://rosarahimi.github.io/RoQiot').replace(/\/$/, '')
const routes = ['', '/robots', '/studio', '/research', '/projects', '/media', '/partners', '/support', '/about', '/contact', '/legal/privacy', '/legal/terms', '/legal/sales', '/legal/warranty', '/legal/shipping', '/legal/custom-manufacturing']
const today = new Date().toISOString().slice(0, 10)
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes.map(r => `  <url><loc>${site}${r}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`)
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /dashboard\nSitemap: ${site}/sitemap.xml\n`)
console.log('postbuild: 404.html, sitemap.xml, robots.txt written for', site)
