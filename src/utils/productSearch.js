/**
 * Smart Vietnamese product search utility shared between AppHeader dropdown and ProductListView.
 * - Normalizes Vietnamese diacritics (đ -> d, strips accents)
 * - Handles multi-word queries in any order
 * - Handles model code punctuation differences (e.g. "FB-12" / "FB -12" / "FB12", "UK-3000" / "UK3000", "PA4.8" / "PA48")
 * - Ranks exact title matches and priced products (price > 0) first
 */

const CATEGORY_SYNONYMS = {
  'loa-full': 'loa full karaoke loa dung loa bookshelf',
  'loa-sub': 'loa sub tram sieu tram subwoofer sub hoi sub dien',
  'cuc-day': 'cuc day cong suat main amply am ly',
  'vang-so-micro': 'vang so vang co micro mic khong day mixer crossover nang tieng dac',
  'loa-di-dong': 'loa di dong loa keo loa xach tay',
  'phu-kien-nguon': 'quan ly nguon phu kien day loa'
}

export function normalizeVietnamese(input) {
  return String(input || '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9+.\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function toCompactCode(input) {
  return normalizeVietnamese(input).replace(/[^a-z0-9+]/g, '')
}

function buildProductSearchIndex(item) {
  const nameNorm = normalizeVietnamese(item?.name)
  const nameCompact = toCompactCode(item?.name)
  const descNorm = normalizeVietnamese(item?.shortDesc)
  const badgeNorm = normalizeVietnamese(item?.badge)
  const bassNorm = normalizeVietnamese(item?.bassSize)
  const idNorm = normalizeVietnamese(item?.id)
  const catSyn = CATEGORY_SYNONYMS[item?.category] || normalizeVietnamese(item?.category)

  let specsNorm = ''
  if (item?.specs && typeof item.specs === 'object') {
    specsNorm = normalizeVietnamese(
      Object.entries(item.specs)
        .map(([k, v]) => `${k} ${v}`)
        .join(' ')
    )
  }

  const fullText = `${nameNorm} ${descNorm} ${badgeNorm} ${bassNorm} ${catSyn} ${idNorm} ${specsNorm}`
  const fullCompact = toCompactCode(`${item?.name || ''} ${item?.id || ''} ${item?.bassSize || ''}`)

  return { nameNorm, nameCompact, fullText, fullCompact }
}

export function scoreProductMatch(item, rawQuery) {
  const normQuery = normalizeVietnamese(rawQuery)
  if (!normQuery) return 1

  const compactQuery = toCompactCode(normQuery)
  const { nameNorm, nameCompact, fullText, fullCompact } = buildProductSearchIndex(item)

  // Tách token bỏ dấu gạch nối rời, giữ gọn các mã model ghép chữ+số
  const rawTokens = normQuery
    .replace(/[-.:/]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

  if (rawTokens.length === 0) return 1

  // Kiểm tra từng từ khóa (hỗ trợ cả khớp chuỗi liền cho mã như FB-12 / FB12 / UK3000 / PA4.8)
  const matchedAllTokens = rawTokens.every(token => {
    if (fullText.includes(token)) return true
    const compactTok = token.replace(/[^a-z0-9+]/g, '')
    if (compactTok.length >= 2 && fullCompact.includes(compactTok)) return true
    return false
  })

  const isModelLikeQuery = /\d/.test(compactQuery)
  const matchedCompactWhole = isModelLikeQuery && compactQuery.length >= 3 && fullCompact.includes(compactQuery)

  if (!matchedAllTokens && !matchedCompactWhole) {
    return 0
  }

  let score = 100

  const paddedName = ` ${nameNorm} `
  const paddedQuery = ` ${normQuery} `

  // Ưu tiên khớp chính xác nguyên cụm từ (có ranh giới từ) trong tên sản phẩm
  if (paddedName.includes(paddedQuery) || (isModelLikeQuery && compactQuery.length >= 3 && nameCompact.includes(compactQuery))) {
    score += 550
  } else if (nameNorm.includes(normQuery)) {
    score += 380
  } else if (rawTokens.every(tok => paddedName.includes(` ${tok} `) || (/\d/.test(tok) && nameCompact.includes(tok)))) {
    score += 320
  }

  // Ưu tiên sản phẩm đã có giá công khai lên trên sản phẩm Liên hệ
  if (Number(item?.price) > 0) {
    score += 120
  }

  // Điểm phụ theo độ phổ biến
  score += Math.min(40, Number(item?.reviewsCount || 0) * 0.4)

  return score
}

export function searchProducts(products, rawQuery) {
  if (!Array.isArray(products)) return []
  const q = String(rawQuery || '').trim()
  if (!q) return products

  const scored = []
  for (let i = 0; i < products.length; i++) {
    const item = products[i]
    const score = scoreProductMatch(item, q)
    if (score > 0) {
      scored.push({ item, score })
    }
  }

  scored.sort((a, b) => b.score - a.score)
  return scored.map(entry => entry.item)
}

export function searchCombos(combos, rawQuery) {
  if (!Array.isArray(combos)) return []
  const normQuery = normalizeVietnamese(rawQuery)
  if (!normQuery) return []

  const tokens = normQuery
    .replace(/[-.:/]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

  return combos.filter(c => {
    const hay = normalizeVietnamese(
      `${c?.name || ''} ${c?.id || ''} ${c?.roomSize || ''} ${c?.price || ''} dan karaoke combo bo dan`
    )
    return tokens.every(t => hay.includes(t))
  })
}
