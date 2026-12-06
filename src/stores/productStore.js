import { defineStore } from 'pinia'
import productsData from '../data/products.json'
import combosData from '../data/combos.json'
import categoriesData from '../data/categories.json'
import { apiRequest } from '../utils/api'

const LEGACY_VIDEO_RE = /ScMzIvxBSi4|kJQP7kiw5Fk/
let productsInFlight = null
let combosInFlight = null
let lastProductsFetchedAt = 0
let lastCombosFetchedAt = 0

const getStoredProducts = () => {
  try {
    const local = JSON.parse(localStorage.getItem('audioshop_products'))
    if (!local || !Array.isArray(local) || local.length === 0) return productsData
    const localById = new Map(local.map(p => [p.id, p]))
    const defaultsById = new Map(productsData.map(p => [p.id, p]))
    const result = local.map(item => {
      const def = defaultsById.get(item.id)
      if (!def) return item
      const cleanVideo = LEGACY_VIDEO_RE.test(item.videoUrl || '') ? def.videoUrl : item.videoUrl
      const cleanTitle = LEGACY_VIDEO_RE.test(item.videoUrl || '') ? def.videoTitle : item.videoTitle
      const cleanDesc = typeof item.shortDesc === 'string'
        ? item.shortDesc.replace('dập tắt tiếng rít', 'triệt tiêu tiếng hú rít')
        : item.shortDesc
      return { ...def, ...item, videoUrl: cleanVideo, videoTitle: cleanTitle, shortDesc: cleanDesc }
    })

    // Tự động bổ sung các sản phẩm mới từ danh mục nếu chưa có trong bộ nhớ cục bộ
    for (const def of productsData) {
      if (!localById.has(def.id)) {
        result.push(def)
      }
    }

    return result
  } catch (e) {
    return productsData
  }
}

const getStoredCombos = () => {
  try {
    const local = JSON.parse(localStorage.getItem('audioshop_combos'))
    if (!local || !Array.isArray(local) || local.length === 0) return combosData
    const localById = new Map(local.map(c => [c.id, c]))
    const defaultsById = new Map(combosData.map(c => [c.id, c]))

    const result = local.map(item => {
      const targetId = item.id === 'dan-karaoke-19tr' ? 'CB-19TR' : (item.id === 'dan-karaoke-29tr' ? 'CB-29TR' : item.id)
      const def = defaultsById.get(targetId) || defaultsById.get(item.id)
      if (!def) return { ...item, id: targetId }
      const isLegacy = LEGACY_VIDEO_RE.test(item.videoUrl || '')
      return {
        ...def,
        ...item,
        id: targetId,
        totalRealValue: item.totalRealValue || def.totalRealValue,
        savedAmount: item.savedAmount || Math.max(0, (item.totalRealValue || def.totalRealValue || item.listPrice) - item.price),
        videoUrl: isLegacy ? def.videoUrl : (item.videoUrl ?? ''),
        videoTitle: isLegacy ? def.videoTitle : (item.videoTitle ?? '')
      }
    })

    return result
  } catch (e) {
    return combosData
  }
}

export const useProductStore = defineStore('product', {
  state: () => ({
    products: getStoredProducts(),
    combos: getStoredCombos(),
    categories: categoriesData,
    selectedCategory: 'all',
    selectedRoomFilter: 'all',
    searchQuery: '',
    isLoading: false,
    isLiveConnected: false
  }),

  getters: {
    filteredProducts: (state) => {
      return state.products.filter(item => {
        const matchesCategory = state.selectedCategory === 'all' || item.category === state.selectedCategory
        const matchesSearch = !state.searchQuery || 
          item.name.toLowerCase().includes(state.searchQuery.toLowerCase()) ||
          item.shortDesc?.toLowerCase().includes(state.searchQuery.toLowerCase())
        return matchesCategory && matchesSearch
      })
    },

    featuredSpeakers: (state) => {
      return state.products.filter(item => item.category === 'loa-full' || item.category === 'loa-sub')
    },

    getProductById: (state) => {
      return (id) => state.products.find(item => item.id === id || item.slug === id)
    },

    getComboById: (state) => {
      return (id) => state.combos.find(item => item.id === id)
    }
  },

  actions: {
    setCategory(catId) {
      this.selectedCategory = catId
    },
    setSearchQuery(query) {
      this.searchQuery = query
    },

    async fetchProducts(force = false) {
      if (productsInFlight) return productsInFlight
      if (!force && lastProductsFetchedAt && Date.now() - lastProductsFetchedAt < 30000 && this.isLiveConnected) {
        return
      }
      this.isLoading = true
      productsInFlight = (async () => {
        try {
          const res = await apiRequest('/products')
          if (res.success && Array.isArray(res.data) && res.data.length > 0) {
            this.products = res.data
            localStorage.setItem('audioshop_products', JSON.stringify(res.data))
            this.isLiveConnected = true
            lastProductsFetchedAt = Date.now()
          } else {
            this.products = getStoredProducts()
          }
        } catch (err) {
          this.products = getStoredProducts()
          console.warn('[API Fallback]: Đang dùng dữ liệu local cho products')
        } finally {
          this.isLoading = false
          productsInFlight = null
        }
      })()
      return productsInFlight
    },

    async fetchCombos(force = false) {
      if (combosInFlight) return combosInFlight
      if (!force && lastCombosFetchedAt && Date.now() - lastCombosFetchedAt < 30000 && this.isLiveConnected) {
        return
      }
      combosInFlight = (async () => {
        try {
          const res = await apiRequest('/combos')
          if (res.success && Array.isArray(res.data) && res.data.length > 0) {
            this.combos = res.data
            localStorage.setItem('audioshop_combos', JSON.stringify(res.data))
            this.isLiveConnected = true
            lastCombosFetchedAt = Date.now()
          } else {
            this.combos = getStoredCombos()
          }
        } catch (err) {
          this.combos = getStoredCombos()
          console.warn('[API Fallback]: Đang dùng dữ liệu local cho combos')
        } finally {
          combosInFlight = null
        }
      })()
      return combosInFlight
    },

    async refreshProducts(force = false) {
      await Promise.all([this.fetchProducts(force), this.fetchCombos(force)])
    }
  }
})
