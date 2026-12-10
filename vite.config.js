import fs from 'node:fs'
import path from 'node:path'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const SITE_URL = 'https://www.amek.io.vn'

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function loadJsonSafe(relPath) {
  try {
    const abs = path.resolve(process.cwd(), relPath)
    if (!fs.existsSync(abs)) return []
    return JSON.parse(fs.readFileSync(abs, 'utf8'))
  } catch {
    return []
  }
}

async function loadCatalogProductsSafe() {
  try {
    const abs = path.resolve(process.cwd(), 'server/catalogProducts.js')
    if (!fs.existsSync(abs)) return []
    const mod = await import(`file://${abs.replace(/\\/g, '/')}`)
    return Array.isArray(mod.catalogProducts) ? mod.catalogProducts : []
  } catch {
    return []
  }
}

function buildRouteHtml(baseHtml, meta) {
  let html = baseHtml
  const safeTitle = escapeHtml(meta.title)
  const safeDesc = escapeHtml(meta.description)
  const safeUrl = meta.url
  const safeImage = meta.image || `${SITE_URL}/images/combos/combo-29tr.png`
  const safeImageAlt = escapeHtml(meta.imageAlt || meta.title)

  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${safeTitle}</title>`)
  html = html.replace(
    /<meta\s+name="description"[\s\S]*?\/>/,
    `<meta name="description" content="${safeDesc}" />`
  )
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${safeUrl}" />`
  )
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:url" content="${safeUrl}" />`
  )
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:title" content="${safeTitle}" />`
  )
  html = html.replace(
    /<meta\s+property="og:description"[\s\S]*?\/>/,
    `<meta property="og:description" content="${safeDesc}" />`
  )
  html = html.replace(
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:image" content="${safeImage}" />${meta.imageType ? `\n    <meta property="og:image:type" content="${meta.imageType}" />` : ''}`
  )
  html = html.replace(
    /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:image:alt" content="${safeImageAlt}" />`
  )
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:title" content="${safeTitle}" />`
  )
  html = html.replace(
    /<meta\s+name="twitter:description"[\s\S]*?\/>/,
    `<meta name="twitter:description" content="${safeDesc}" />`
  )
  html = html.replace(
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:image" content="${safeImage}" />`
  )

  if (meta.ogType) {
    html = html.replace(
      /<meta\s+property="og:type"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:type" content="${meta.ogType}" />`
    )
  }

  if (meta.jsonLd) {
    const ldBlock = `    <script type="application/ld+json">${JSON.stringify(meta.jsonLd)}</script>\n  </head>`
    html = html.replace('</head>', ldBlock)
  }

  return html
}

function routeSeoPrerenderPlugin() {
  const staticRoutes = [
    {
      path: 'lich-trinh',
      url: `${SITE_URL}/lich-trinh`,
      title: 'Lịch Hỗ Trợ & Căn Chỉnh Dàn Karaoke Tại Nhà — Tú Audio',
      description: 'Xem lịch tuyến anh Tú đi các tỉnh & chọn khung giờ đặt hẹn hỗ trợ căn chỉnh vang số, lắp đặt và hát thử dàn karaoke tận nhà. Hotline/Zalo: 0984.259.898.',
      image: `${SITE_URL}/images/og-lich-trinh.jpg?v=3`,
      imageType: 'image/jpeg',
      imageAlt: 'Lịch hỗ trợ lắp đặt và căn chỉnh dàn karaoke tại nhà — Tú Audio',
      priority: '0.9',
      changefreq: 'daily'
    },
    {
      path: 'dan-karaoke',
      url: `${SITE_URL}/dan-karaoke`,
      title: '5 Gói Dàn Karaoke Gia Đình Trọn Bộ (14.5tr – 39.5tr) — Tú Audio',
      description: 'Bảng giá và cấu hình chi tiết 5 gói dàn karaoke gia đình phối ghép chuẩn pha, chống hú rít tuyệt đối, hát thử tận nhà ưng ý mới thanh toán.',
      image: `${SITE_URL}/images/combos/combo-29tr.png`,
      imageAlt: '5 Gói Dàn Karaoke Gia Đình Trọn Bộ Tú Audio',
      priority: '0.9',
      changefreq: 'daily'
    },
    {
      path: 'san-pham',
      url: `${SITE_URL}/san-pham`,
      title: 'Kho Loa Full, Loa Sub, Cục Đẩy & Vang Số Chính Hãng — Tú Audio',
      description: 'Danh mục loa full bass 30, loa sub hơi 40, cục đẩy công suất, vang số chống hú CM x16+ và PF K9 chính hãng, bảo hành 24 tháng tại Tú Audio.',
      image: `${SITE_URL}/images/combos/combo-24tr.png`,
      imageAlt: 'Kho Loa & Thiết Bị Âm Thanh Chính Hãng Tú Audio',
      priority: '0.9',
      changefreq: 'daily'
    },
    {
      path: 'thu-cu-doi-moi',
      url: `${SITE_URL}/thu-cu-doi-moi`,
      title: 'Thu Cũ Đổi Mới Dàn Karaoke — Định Giá Nhanh 15 Phút — Tú Audio',
      description: 'Hỗ trợ thu lại loa cũ, amply cũ, vang cũ giá cao sát thị trường trừ thẳng hóa đơn lên đời dàn karaoke mới tại nhà bán kính 50km.',
      image: `${SITE_URL}/images/combos/combo-19tr.png`,
      imageAlt: 'Thu Cũ Đổi Mới Dàn Karaoke Tú Audio',
      priority: '0.8',
      changefreq: 'weekly'
    },
    {
      path: 'kien-thuc',
      url: `${SITE_URL}/kien-thuc`,
      title: 'Kiến Thức Chỉnh Vang Số, Chọn Loa & Công Trình Thực Tế — Tú Audio',
      description: 'Hướng dẫn chỉnh vang số chống hú rít, chọn loa theo diện tích phòng và nhật ký công trình lắp đặt dàn karaoke gia đình thực tế tại miền Bắc.',
      image: `${SITE_URL}/images/combos/combo-29tr.png`,
      imageAlt: 'Kiến Thức Âm Thanh & Công Trình Thực Tế Tú Audio',
      priority: '0.9',
      changefreq: 'daily'
    },
    {
      path: 'zalo',
      url: `${SITE_URL}/zalo`,
      title: 'Nhóm Zalo Hỗ Trợ Kỹ Thuật Chính Chủ — Tú Audio (0984.259.898)',
      description: 'Kênh hỗ trợ kỹ thuật chính chủ của anh Phùng Văn Tú (Tú Audio Vĩnh Yên). Mở trực tiếp ứng dụng Zalo, không yêu cầu mật khẩu hay OTP.',
      image: `${SITE_URL}/images/og-zalo.jpg?v=1`,
      imageType: 'image/jpeg',
      imageAlt: 'Nhóm Zalo Hỗ Trợ Kỹ Thuật Chính Chủ Tú Audio 0984.259.898',
      priority: '0.7',
      changefreq: 'monthly'
    }
  ]

  return {
    name: 'route-seo-prerender',
    async closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist')
      const indexPath = path.join(distDir, 'index.html')
      if (!fs.existsSync(indexPath)) return
      const baseHtml = fs.readFileSync(indexPath, 'utf8')
      const today = new Date().toISOString().slice(0, 10)

      const sitemapEntries = [
        { loc: `${SITE_URL}/`, lastmod: today, changefreq: 'daily', priority: '1.0' }
      ]

      const writeRouteFile = (relRoute, html) => {
        // Ghi cả <route>/index.html lẫn <route>.html để Vercel phục vụ trực tiếp cho mọi dạng URL
        const dirOut = path.join(distDir, relRoute)
        fs.mkdirSync(dirOut, { recursive: true })
        fs.writeFileSync(path.join(dirOut, 'index.html'), html, 'utf8')
        const flatOut = path.join(distDir, `${relRoute}.html`)
        fs.mkdirSync(path.dirname(flatOut), { recursive: true })
        fs.writeFileSync(flatOut, html, 'utf8')
      }

      // 1. Các trang tĩnh chính
      for (const r of staticRoutes) {
        const html = buildRouteHtml(baseHtml, r)
        writeRouteFile(r.path, html)
        sitemapEntries.push({
          loc: r.url,
          lastmod: today,
          changefreq: r.changefreq,
          priority: r.priority
        })
      }

      // 2. Toàn bộ bài viết Kiến Thức & Công Trình (/kien-thuc/:slug)
      const articles = loadJsonSafe('src/data/articles.json')
      for (const art of articles) {
        if (!art?.slug || art.status === 'DRAFT') continue
        const url = `${SITE_URL}/kien-thuc/${art.slug}`
        const absImg = art.cover_image?.startsWith('http')
          ? art.cover_image
          : `${SITE_URL}${art.cover_image || '/images/combos/combo-29tr.png'}`

        const html = buildRouteHtml(baseHtml, {
          url,
          title: art.seo_title || `${art.title} | Tú Audio`,
          description: art.seo_description || art.excerpt || art.title,
          image: absImg,
          imageAlt: art.title,
          ogType: 'article',
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: art.title,
            description: art.seo_description || art.excerpt,
            image: absImg,
            datePublished: art.created_at || `${today}T08:00:00Z`,
            dateModified: art.updated_at || `${today}T08:00:00Z`,
            author: { '@type': 'Person', name: 'Kỹ sư Tú Audio' },
            publisher: {
              '@type': 'Organization',
              name: 'Tú Audio',
              logo: { '@type': 'ImageObject', url: `${SITE_URL}/favicon-192x192.png` }
            },
            mainEntityOfPage: { '@type': 'WebPage', '@id': url }
          }
        })
        writeRouteFile(`kien-thuc/${art.slug}`, html)
        sitemapEntries.push({
          loc: url,
          lastmod: (art.updated_at || today).slice(0, 10),
          changefreq: 'weekly',
          priority: '0.8'
        })
      }

      // 3. Toàn bộ sản phẩm (/san-pham/:id) hợp nhất từ products.json & catalogProducts.js
      const baseProducts = loadJsonSafe('src/data/products.json')
      const catalogProducts = await loadCatalogProductsSafe()
      const seenProductIds = new Set()
      const mergedProducts = []
      for (const p of [...baseProducts, ...catalogProducts]) {
        if (!p?.id || seenProductIds.has(p.id)) continue
        seenProductIds.add(p.id)
        mergedProducts.push(p)
      }

      for (const p of mergedProducts) {
        const safeId = String(p.id).replace(/[^a-zA-Z0-9-_]/g, '')
        if (!safeId) continue
        const url = `${SITE_URL}/san-pham/${safeId}`
        const absImg = p.image?.startsWith('http')
          ? p.image
          : `${SITE_URL}${p.image || '/images/combos/combo-29tr.png'}`
        const priceTxt = Number(p.price) > 0 ? ` — Giá ${Number(p.price).toLocaleString('vi-VN')}đ` : ''

        const html = buildRouteHtml(baseHtml, {
          url,
          title: `${p.name}${priceTxt} | Tú Audio`,
          description: p.shortDesc || `${p.name} chính hãng tại Tú Audio. Hỗ trợ phối ghép, lắp đặt & căn chỉnh tận nhà bán kính 50km. Hotline/Zalo: 0984.259.898.`,
          image: absImg,
          imageAlt: p.name,
          ogType: 'product'
        })
        writeRouteFile(`san-pham/${safeId}`, html)
        sitemapEntries.push({
          loc: url,
          lastmod: today,
          changefreq: 'weekly',
          priority: '0.7'
        })
      }

      // 4. Tự động xuất sitemap.xml đầy đủ vào dist/sitemap.xml và đồng bộ public/sitemap.xml
      const sitemapXml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...sitemapEntries.map(
          (e) =>
            `  <url>\n    <loc>${escapeXml(e.loc)}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`
        ),
        '</urlset>'
      ].join('\n')

      fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf8')
      const pubSitemap = path.resolve(process.cwd(), 'public/sitemap.xml')
      fs.writeFileSync(pubSitemap, sitemapXml, 'utf8')
      console.log(`[route-seo-prerender] Generated ${staticRoutes.length} core pages, ${articles.length} articles, ${mergedProducts.length} products, ${sitemapEntries.length} sitemap URLs.`)
    }
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), routeSeoPrerenderPlugin()],
})
