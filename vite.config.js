import fs from 'node:fs'
import path from 'node:path'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

function routeOgHtmlPlugin() {
  const routes = [
    {
      dir: 'lich-trinh',
      url: 'https://www.amek.io.vn/lich-trinh',
      title: 'Lịch Hỗ Trợ &amp; Căn Chỉnh Dàn Karaoke Tại Nhà — Tú Audio',
      description: 'Xem lịch tuyến anh Tú đi các tỉnh &amp; chọn khung giờ đặt hẹn hỗ trợ căn chỉnh vang số, lắp đặt và hát thử dàn karaoke tận nhà. Hotline/Zalo: 0984.259.898.',
      image: 'https://www.amek.io.vn/images/og-lich-trinh.jpg?v=2',
      imageAlt: 'Lịch hỗ trợ lắp đặt và căn chỉnh dàn karaoke tại nhà — Tú Audio'
    }
  ]

  return {
    name: 'route-og-html',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist')
      const indexPath = path.join(distDir, 'index.html')
      if (!fs.existsSync(indexPath)) return
      const baseHtml = fs.readFileSync(indexPath, 'utf8')

      for (const r of routes) {
        let html = baseHtml
        html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${r.title}</title>`)
        html = html.replace(
          /<meta\s+name="description"[\s\S]*?\/>/,
          `<meta name="description" content="${r.description}" />`
        )
        html = html.replace(
          /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/,
          `<link rel="canonical" href="${r.url}" />`
        )
        html = html.replace(
          /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
          `<meta property="og:url" content="${r.url}" />`
        )
        html = html.replace(
          /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
          `<meta property="og:title" content="${r.title}" />`
        )
        html = html.replace(
          /<meta\s+property="og:description"[\s\S]*?\/>/,
          `<meta property="og:description" content="${r.description}" />`
        )
        html = html.replace(
          /<meta\s+property="og:image"\s+content="[^"]*"\s*\/>/,
          `<meta property="og:image" content="${r.image}" />\n    <meta property="og:image:type" content="image/jpeg" />`
        )
        html = html.replace(
          /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/>/,
          `<meta property="og:image:alt" content="${r.imageAlt}" />`
        )
        html = html.replace(
          /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
          `<meta name="twitter:title" content="${r.title}" />`
        )
        html = html.replace(
          /<meta\s+name="twitter:description"[\s\S]*?\/>/,
          `<meta name="twitter:description" content="${r.description}" />`
        )
        html = html.replace(
          /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/>/,
          `<meta name="twitter:image" content="${r.image}" />`
        )

        const outDir = path.join(distDir, r.dir)
        fs.mkdirSync(outDir, { recursive: true })
        fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8')
      }
    }
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), routeOgHtmlPlugin()],
})
