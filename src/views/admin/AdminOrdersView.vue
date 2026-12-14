<template>
  <div class="adm-page">
    <!-- Đầu trang Đơn Đặt Mua Lẻ (Desktop) -->
    <div class="adm-page-head adm-hide-mobile">
      <div>
        <h1 class="adm-page-title">Quản Lý Đơn Đặt Mua Lẻ (Giỏ Hàng)</h1>
        <p class="adm-page-sub">
          Theo dõi đơn hàng giỏ hàng từ Website, kiểm tra thanh toán COD / VietQR và in phiếu vận chuyển.
        </p>
      </div>
      <div class="adm-head-actions">
        <button type="button" class="adm-btn" :disabled="ordersRefreshing" @click="refreshOrders(false)">
          {{ ordersRefreshing ? 'Đang cập nhật…' : '↻ Cập nhật đơn' }}
        </button>
        <button type="button" class="adm-btn adm-btn-export" @click="exportOrdersCsv">
          <AdminIcon name="download" :size="15" />
          <span>Xuất Excel (CSV)</span>
        </button>
      </div>
    </div>

    <!-- 4 Chỉ Số KPI Đơn Hàng (Desktop) -->
    <div class="adm-kpi-grid adm-hide-mobile">
      <div
        :class="['adm-kpi-card clickable', { 'active-kpi': statusFilter === 'ALL' }]"
        @click="statusFilter = 'ALL'"
      >
        <div class="adm-kpi-info">
          <span class="adm-kpi-label">Tổng Đơn Giỏ Hàng</span>
          <span class="adm-kpi-value">{{ adminStore.orders.length }} đơn</span>
          <span class="adm-kpi-meta">Tổng giá trị: <strong>{{ formatCurrency(allOrdersValue) }}</strong></span>
        </div>
        <div class="adm-kpi-icon tone-blue">
          <AdminIcon name="orders" :size="20" />
        </div>
      </div>

      <div
        :class="['adm-kpi-card clickable', { 'active-kpi': statusFilter === 'MOI' }]"
        @click="statusFilter = 'MOI'"
      >
        <div class="adm-kpi-info">
          <span class="adm-kpi-label">Đơn Mới Chờ Duyệt</span>
          <span class="adm-kpi-value">{{ adminStore.newOrdersCount }} đơn</span>
          <span class="adm-kpi-meta">Cần gọi xác nhận địa chỉ nhận</span>
        </div>
        <div class="adm-kpi-icon tone-red">
          <AdminIcon name="bell" :size="20" />
        </div>
      </div>

      <div
        :class="['adm-kpi-card clickable', { 'active-kpi': statusFilter === 'DANG_GIAO' }]"
        @click="statusFilter = 'DANG_GIAO'"
      >
        <div class="adm-kpi-info">
          <span class="adm-kpi-label">Đang Đóng Gói / Giao</span>
          <span class="adm-kpi-value">{{ shippingCount }} đơn</span>
          <span class="adm-kpi-meta">Bao gồm đã xác nhận &amp; đang giao</span>
        </div>
        <div class="adm-kpi-icon tone-gold">
          <AdminIcon name="calendar" :size="20" />
        </div>
      </div>

      <div
        :class="['adm-kpi-card clickable', { 'active-kpi': statusFilter === 'HOAN_THANH' }]"
        @click="statusFilter = 'HOAN_THANH'"
      >
        <div class="adm-kpi-info">
          <span class="adm-kpi-label">Đơn Đã Hoàn Thành</span>
          <span class="adm-kpi-value">{{ adminStore.completedOrdersCount }} đơn</span>
          <span class="adm-kpi-meta">Thực thu: <strong>{{ formatCurrency(completedRevenue) }}</strong></span>
        </div>
        <div class="adm-kpi-icon tone-green">
          <AdminIcon name="check" :size="20" />
        </div>
      </div>
    </div>

    <!-- Bảng Đơn Hàng & Bộ Lọc -->
    <div class="adm-card">
      <!-- Thanh tìm kiếm & lọc siêu gọn cho Mobile -->
      <div class="xsm-list-bar mobile-only">
        <div class="xsm-list-search-row">
          <div class="adm-search-box">
            <AdminIcon name="search" :size="16" class="search-ico" />
            <input type="search" v-model="searchQuery" placeholder="Tìm mã đơn, tên khách, SĐT..." />
          </div>
          <button type="button" class="xsm-add-circle-btn" :disabled="ordersRefreshing" @click="refreshOrders(false)" aria-label="Làm mới đơn">
            <AdminIcon name="sync" :size="18" />
          </button>
        </div>

        <div class="xsm-filter-pills">
          <button type="button" :class="['xsm-fpill', { active: statusFilter === 'ALL' }]" @click="statusFilter = 'ALL'">
            Tất cả <b>{{ adminStore.orders.length }}</b>
          </button>
          <button type="button" :class="['xsm-fpill', { active: statusFilter === 'MOI' }]" @click="statusFilter = 'MOI'">
            Đơn mới <b>{{ adminStore.newOrdersCount }}</b>
          </button>
          <button type="button" :class="['xsm-fpill', { active: statusFilter === 'DANG_GIAO' }]" @click="statusFilter = 'DANG_GIAO'">
            Đang giao <b>{{ shippingCount }}</b>
          </button>
          <button type="button" :class="['xsm-fpill', { active: statusFilter === 'HOAN_THANH' }]" @click="statusFilter = 'HOAN_THANH'">
            Hoàn tất <b>{{ adminStore.completedOrdersCount }}</b>
          </button>
        </div>
      </div>

      <div class="adm-toolbar desktop-only">
        <div class="adm-toolbar-row">
          <div class="adm-search-box">
            <AdminIcon name="search" :size="16" class="search-ico" />
            <input
              type="text"
              v-model="searchQuery"
              placeholder="Tìm mã đơn, tên khách, số điện thoại, tên thiết bị..."
            />
          </div>

          <select v-model="statusFilter" class="adm-select-filter" aria-label="Lọc trạng thái đơn hàng">
            <option value="ALL">Mọi trạng thái ({{ adminStore.orders.length }})</option>
            <option value="MOI">Đơn mới chờ duyệt ({{ adminStore.newOrdersCount }})</option>
            <option value="DA_XAC_NHAN">Đã xác nhận</option>
            <option value="DANG_GIAO">Đang vận chuyển</option>
            <option value="HOAN_THANH">Đã giao thành công ({{ adminStore.completedOrdersCount }})</option>
            <option value="HUY">Đã hủy</option>
          </select>

          <select v-model="paymentFilter" class="adm-select-filter">
            <option value="ALL">Mọi hình thức thanh toán</option>
            <option value="COD">Thu hộ khi nhận (COD)</option>
            <option value="BANK">Chuyển khoản VietQR</option>
          </select>

          <div class="adm-date-filter">
            <label><span>Từ ngày</span><input v-model="fromDate" type="date" aria-label="Ngày bắt đầu lọc đơn hàng" /></label>
            <label><span>Đến ngày</span><input v-model="toDate" type="date" aria-label="Ngày kết thúc lọc đơn hàng" /></label>
            <button type="button" class="adm-date-clear" :disabled="!isDateActive" @click="clearDates">Xóa ngày</button>
          </div>
        </div>
        <p v-if="isDateLoading || dateError" :class="['adm-date-status', { error: dateError }]">
          {{ dateError || 'Đang tải đơn hàng theo ngày từ máy chủ…' }}
        </p>
      </div>

      <!-- Thẻ Đơn Hàng Chuẩn Mobile App (<= 768px) -->
      <div class="adm-m-cards mobile-only">
        <article v-for="ord in filteredOrders" :key="`m-ord-${ord.id}`" class="adm-m-card">
          <div class="adm-m-card-top">
            <div style="min-width: 0; flex: 1;">
              <div class="adm-m-card-title">{{ ord.customerName }}</div>
              <div class="adm-m-card-sub">{{ shortCode(ord.id) }} · {{ ord.createdAt }}</div>
            </div>
            <strong class="ord-total">{{ formatCurrency(ord.totalAmount) }}</strong>
          </div>

          <div class="adm-m-meta-row">
            <span :class="['adm-badge', ord.paymentMethod === 'COD' ? 'adm-badge-gold' : 'adm-badge-blue']">
              {{ ord.paymentMethod === 'COD' ? 'Thu hộ COD' : 'VietQR CK' }}
            </span>
            <span class="adm-m-card-sub">
              <AdminIcon name="pin" :size="12" />
              <span>{{ ord.shippingAddress }}</span>
            </span>
          </div>

          <div class="adm-m-note">
            <span v-for="(it, idx) in ord.items" :key="idx">
              {{ idx > 0 ? ' · ' : '' }}<strong>{{ it.quantity }}x</strong> {{ it.name }}
            </span>
          </div>

          <div class="adm-m-meta-row" style="justify-content: space-between;">
            <select
              :value="ord.status"
              @change="updateStatus(ord.id, $event.target.value)"
              :class="['adm-status-select', getStatusClass(ord.status)]"
              style="flex: 1; height: 38px; font-size: 0.79rem;"
            >
              <option value="MOI">Đơn mới</option>
              <option value="DA_XAC_NHAN">Đã xác nhận</option>
              <option value="DANG_GIAO">Đang vận chuyển</option>
              <option value="HOAN_THANH">Đã giao thành công</option>
              <option value="HUY">Đã hủy</option>
            </select>
            <button
              v-if="isSuperAdmin"
              type="button"
              class="adm-m-act-btn danger"
              style="width: 38px; height: 38px; flex: none; padding: 0;"
              @click="handleDelete(ord.id)"
              aria-label="Xóa đơn hàng"
            >
              <AdminIcon name="trash" :size="15" />
            </button>
          </div>

          <div class="adm-m-actions">
            <a :href="`tel:${cleanPhone(ord.customerPhone)}`" class="adm-m-act-btn call">
              <AdminIcon name="phone" :size="14" />
              <span>Gọi</span>
            </a>
            <a
              :href="`https://zalo.me/${cleanPhone(ord.customerPhone)}`"
              target="_blank"
              rel="noopener noreferrer"
              class="adm-m-act-btn zalo"
            >
              <AdminIcon name="message" :size="14" />
              <span>Zalo</span>
            </a>
            <button type="button" class="adm-m-act-btn primary" @click="selectedOrder = ord">
              <AdminIcon name="printer" :size="14" />
              <span>Phiếu đơn</span>
            </button>
          </div>
        </article>

        <div v-if="!isDateLoading && !dateError && filteredOrders.length === 0" class="adm-m-empty">
          {{ adminStore.orders.length === 0 ? 'Chưa có đơn đặt mua lẻ nào.' : 'Không tìm thấy đơn đặt mua lẻ nào phù hợp với bộ lọc.' }}
        </div>
      </div>

      <div class="adm-table-wrap desktop-only">
        <table class="adm-table">
          <thead>
            <tr>
              <th>Mã Đơn / Ngày Đặt</th>
              <th>Khách Nhận &amp; Địa Chỉ</th>
              <th>Thiết Bị Đặt Mua</th>
              <th>Tổng Thanh Toán</th>
              <th>Hình Thức</th>
              <th>Trạng Thái Đơn</th>
              <th class="th-right">Thao Tác</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="ord in filteredOrders" :key="ord.id">
              <td>
                <strong class="ord-code" :title="ord.id">{{ shortCode(ord.id) }}</strong>
                <span class="sub-line">{{ ord.createdAt }}</span>
              </td>

              <td>
                <strong class="cust-name">{{ ord.customerName }}</strong>
                <div class="adm-contact-row">
                  <a :href="`tel:${cleanPhone(ord.customerPhone)}`" class="adm-contact-chip">
                    <AdminIcon name="phone" :size="12" />
                    {{ ord.customerPhone }}
                  </a>
                  <a
                    :href="`https://zalo.me/${cleanPhone(ord.customerPhone)}`"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="adm-contact-chip zalo"
                  >
                    Zalo
                  </a>
                </div>
                <span class="addr-text">{{ ord.shippingAddress }}</span>
                <span v-if="ord.note" class="note-chip">Ghi chú: {{ ord.note }}</span>
              </td>

              <td>
                <ul class="item-lines">
                  <li v-for="(it, idx) in ord.items" :key="idx">
                    <span class="qty-pill">{{ it.quantity }}x</span>
                    <span>{{ it.name }}</span>
                  </li>
                </ul>
              </td>

              <td>
                <strong class="ord-total">{{ formatCurrency(ord.totalAmount) }}</strong>
              </td>

              <td>
                <span :class="['adm-badge', ord.paymentMethod === 'COD' ? 'adm-badge-gold' : 'adm-badge-blue']">
                  {{ ord.paymentMethod === 'COD' ? 'Thu hộ COD' : 'VietQR CK' }}
                </span>
              </td>

              <td>
                <select
                  :value="ord.status"
                  @change="updateStatus(ord.id, $event.target.value)"
                  :class="['adm-status-select', getStatusClass(ord.status)]"
                >
                  <option value="MOI">Đơn mới</option>
                  <option value="DA_XAC_NHAN">Đã xác nhận</option>
                  <option value="DANG_GIAO">Đang vận chuyển</option>
                  <option value="HOAN_THANH">Đã giao thành công</option>
                  <option value="HUY">Đã hủy</option>
                </select>
              </td>

              <td>
                <div class="action-group">
                  <button
                    type="button"
                    class="adm-btn adm-btn-sm adm-btn-ghost"
                    @click="selectedOrder = ord"
                    title="Xem chi tiết & in phiếu giao hàng"
                  >
                    <AdminIcon name="printer" :size="14" />
                    <span>Phiếu đơn</span>
                  </button>
                  <button
                    v-if="isSuperAdmin"
                    type="button"
                    class="adm-btn adm-btn-sm adm-btn-danger"
                    @click="handleDelete(ord.id)"
                    title="Xóa đơn hàng"
                  >
                    <AdminIcon name="trash" :size="14" />
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="!isDateLoading && !dateError && filteredOrders.length === 0">
              <td colspan="7" class="adm-empty">
                {{ adminStore.orders.length === 0 ? 'Chưa có đơn đặt mua lẻ nào.' : 'Không tìm thấy đơn đặt mua lẻ nào phù hợp với bộ lọc.' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modal Xem Chi Tiết & In Phiếu Xuất Kho / Giao Hàng -->
    <Teleport to="body">
      <div v-if="selectedOrder" class="adm-modal-backdrop" @click.self="selectedOrder = null">
      <div class="adm-modal invoice-modal">
        <div class="adm-modal-head no-print">
          <div>
            <h3>Phiếu Đơn Hàng: {{ shortCode(selectedOrder.id) }}</h3>
            <p>Kiểm tra danh mục thiết bị đóng gói và in phiếu xuất kho kèm kiện hàng</p>
          </div>
          <button type="button" class="adm-modal-close" @click="selectedOrder = null">
            <AdminIcon name="x" :size="18" />
          </button>
        </div>

        <div class="adm-modal-body printable-slip">
          <div class="slip-header">
            <div>
              <strong class="slip-brand">TÚ AUDIO — ÂM THANH KARAOKE CHUYÊN NGHIỆP</strong>
              <span>Showroom Phú Thọ • Hotline kỹ thuật &amp; bảo hành: {{ CONTACT_INFO.phoneDisplay }}</span>
            </div>
            <div class="slip-meta">
              <strong>PHIẾU GIAO THIẾT BỊ</strong>
              <span>Mã đơn: {{ shortCode(selectedOrder.id) }}</span>
              <span>Ngày đặt: {{ selectedOrder.createdAt }}</span>
            </div>
          </div>

          <div class="slip-customer">
            <div><strong>Người nhận:</strong> {{ selectedOrder.customerName }}</div>
            <div><strong>Điện thoại:</strong> {{ selectedOrder.customerPhone }}</div>
            <div><strong>Địa chỉ giao:</strong> {{ selectedOrder.shippingAddress }}</div>
            <div>
              <strong>Thanh toán:</strong>
              {{ selectedOrder.paymentMethod === 'COD' ? 'Thanh toán khi nhận hàng (COD)' : 'Chuyển khoản ngân hàng (VietQR)' }}
            </div>
            <div v-if="selectedOrder.note"><strong>Ghi chú khách hàng:</strong> {{ selectedOrder.note }}</div>
          </div>

          <table class="slip-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Tên Thiết Bị</th>
                <th>SL</th>
                <th>Đơn Giá</th>
                <th>Thành Tiền</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(it, idx) in selectedOrder.items" :key="idx">
                <td>{{ idx + 1 }}</td>
                <td>{{ it.name }}</td>
                <td>{{ it.quantity }}</td>
                <td>{{ formatCurrency(it.price || 0) }}</td>
                <td>{{ formatCurrency((it.price || 0) * (it.quantity || 1)) }}</td>
              </tr>
            </tbody>
          </table>

          <div class="slip-total-row">
            <span>Tổng cộng thanh toán:</span>
            <strong>{{ formatCurrency(selectedOrder.totalAmount) }}</strong>
          </div>
        </div>

        <div class="adm-modal-foot no-print">
          <button type="button" class="adm-btn adm-btn-ghost" @click="selectedOrder = null">Đóng</button>
          <button type="button" class="adm-btn adm-btn-gold" @click="printSlip">
            <AdminIcon name="printer" :size="16" />
            <span>In Phiếu Giao Hàng</span>
          </button>
        </div>
      </div>
    </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useAdminStore } from '../../stores/adminStore'
import { useAuthStore } from '../../stores/authStore'
import { formatCurrency } from '../../utils/formatters'
import { exportRowsToCsv } from '../../utils/csvExport'
import { CONTACT_INFO } from '../../config/contact'
import AdminIcon from '../../components/admin/AdminIcon.vue'
import { useApiDateFilter } from '../../composables/useApiDateFilter'
import { useRouter } from 'vue-router'

const adminStore = useAdminStore()
const router = useRouter()
const authStore = useAuthStore()
const isSuperAdmin = computed(() => authStore.currentUser?.role === 'SUPER_ADMIN')
const dateFilter = useApiDateFilter('/admin/orders', computed(() => adminStore.orders))
const { fromDate, toDate, rows: dateRows, isActive: isDateActive, isLoading: isDateLoading, error: dateError, clearDates, refresh: refreshDateRows } = dateFilter

const searchQuery = ref('')
const statusFilter = ref('ALL')
const paymentFilter = ref('ALL')
const selectedOrder = ref(null)
const ordersRefreshing = ref(false)
let ordersRefreshTimer = null

async function refreshOrders(silent = true) {
  if (ordersRefreshing.value) return
  ordersRefreshing.value = true
  try {
    const refreshed = isDateActive.value ? await refreshDateRows() : await adminStore.refreshOrders(silent)
    if (!refreshed && !silent && isDateActive.value) adminStore.showNotice(dateError.value || 'Không tải được đơn hàng mới nhất.', 'error')
  } finally { ordersRefreshing.value = false }
}

const cleanPhone = (phone) => (phone ? String(phone).replace(/[^0-9]/g, '') : '')

const shortCode = (id) => {
  const s = String(id || '')
  return s.length > 14 ? s.slice(0, 12).toUpperCase() : s
}

const allOrdersValue = computed(() => {
  return adminStore.orders
    .filter(o => o.status !== 'HUY')
    .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0)
})

const completedRevenue = computed(() => {
  return adminStore.orders
    .filter(o => o.status === 'HOAN_THANH')
    .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0)
})

const shippingCount = computed(() => {
  return adminStore.orders.filter(o => ['DA_XAC_NHAN', 'DANG_GIAO'].includes(o.status)).length
})

const statusTabs = computed(() => [
  { key: 'ALL', label: 'Tất Cả', count: adminStore.orders.length },
  { key: 'MOI', label: 'Đơn Mới', count: adminStore.orders.filter(o => o.status === 'MOI').length },
  { key: 'DA_XAC_NHAN', label: 'Đã Xác Nhận', count: adminStore.orders.filter(o => o.status === 'DA_XAC_NHAN').length },
  { key: 'DANG_GIAO', label: 'Đang Giao', count: adminStore.orders.filter(o => o.status === 'DANG_GIAO').length },
  { key: 'HOAN_THANH', label: 'Hoàn Thành', count: adminStore.orders.filter(o => o.status === 'HOAN_THANH').length },
  { key: 'HUY', label: 'Đã Hủy', count: adminStore.orders.filter(o => o.status === 'HUY').length }
])

const filteredOrders = computed(() => {
  const kw = searchQuery.value.toLowerCase().trim()
  return dateRows.value.filter(o => {
    if (statusFilter.value !== 'ALL' && o.status !== statusFilter.value) return false
    if (paymentFilter.value !== 'ALL') {
      const pm = o.paymentMethod === 'COD' ? 'COD' : 'BANK'
      if (pm !== paymentFilter.value) return false
    }
    if (!kw) return true
    const itemNames = (o.items || []).map(i => i.name).join(' ').toLowerCase()
    return (
      o.id?.toLowerCase().includes(kw) ||
      o.customerName?.toLowerCase().includes(kw) ||
      o.customerPhone?.includes(kw) ||
      o.shippingAddress?.toLowerCase().includes(kw) ||
      itemNames.includes(kw)
    )
  })
})

const exportOrdersCsv = () => {
  exportRowsToCsv(
    `danh-sach-don-hang-${new Date().toISOString().slice(0, 10)}.csv`,
    [
      { label: 'Mã Đơn', value: r => r.id },
      { label: 'Ngày đặt', value: r => r.createdAt },
      { label: 'Khách hàng', value: r => r.customerName },
      { label: 'Điện thoại', value: r => r.customerPhone },
      { label: 'Địa chỉ nhận', value: r => r.shippingAddress },
      { label: 'Thiết bị đặt mua', value: r => (r.items || []).map(i => `${i.quantity}x ${i.name}`).join(' | ') },
      { label: 'Tổng tiền', value: r => r.totalAmount || 0 },
      { label: 'Thanh toán', value: r => r.paymentMethod },
      { label: 'Trạng thái', value: r => r.status },
      { label: 'Ghi chú', value: r => r.note || '' }
    ],
    filteredOrders.value
  )
}

const updateStatus = async (id, status) => {
  const saved = await adminStore.updateOrderStatus(id, status)
  if (!saved || status !== 'HOAN_THANH') return
  if (!navigator.geolocation) {
    adminStore.showNotice('Đã giao xong. Trình duyệt này không hỗ trợ xác định vị trí.', 'error')
    return
  }
  navigator.geolocation.getCurrentPosition(position => {
    const location = { lat: position.coords.latitude, lng: position.coords.longitude, updatedAt: new Date().toISOString() }
    localStorage.setItem('deliveryCurrentLocation', JSON.stringify(location))
    router.push({ path: '/admin/customer-map', query: { delivery: '1' } })
  }, () => {
    adminStore.showNotice('Đã giao xong. Cho phép truy cập vị trí để tìm đơn giao tiếp theo gần bạn.', 'error')
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 })
}

const handleDelete = async (id) => {
  const ord = adminStore.orders.find(o => o.id === id)
  const name = ord ? `đơn hàng #${ord.id} (${ord.customerName})` : 'đơn hàng này'
  const ok = await adminStore.confirm({
    title: 'Xóa đơn đặt mua lẻ',
    message: `Anh có chắc chắn muốn xóa ${name} khỏi hệ thống?`,
    confirmText: 'Xác nhận xóa',
    cancelText: 'Hủy bỏ',
    type: 'danger'
  })
  if (ok) {
    adminStore.deleteOrder(id)
  }
}

const printSlip = () => {
  window.print()
}

const getStatusClass = (status) => ({
  MOI: 'adm-status-red',
  DA_XAC_NHAN: 'adm-status-yellow',
  DANG_GIAO: 'adm-status-blue',
  HOAN_THANH: 'adm-status-green',
  HUY: 'adm-status-gray'
}[status] || '')

onMounted(() => {
  refreshOrders()
  ordersRefreshTimer = setInterval(() => {
    if (document.visibilityState === 'visible') refreshOrders()
  }, 20000)
})
onBeforeUnmount(() => { if (ordersRefreshTimer) clearInterval(ordersRefreshTimer) })
</script>

<style scoped>
.th-right {
  text-align: right;
}

.ord-code {
  display: block;
  font-family: var(--font-display);
  font-size: 0.82rem;
  font-weight: 800;
  color: #1d4ed8;
}

.sub-line {
  display: block;
  font-size: 0.73rem;
  color: #64748b;
  margin-top: 2px;
}

.cust-name {
  display: block;
  font-size: 0.86rem;
  color: #0f172a;
}

.addr-text {
  display: block;
  font-size: 0.76rem;
  color: #475569;
  margin-top: 4px;
  max-width: 280px;
}

.note-chip {
  display: inline-block;
  margin-top: 4px;
  font-size: 0.72rem;
  color: #b45309;
  background: #fffbeb;
  border: 1px solid #fde68a;
  padding: 2px 7px;
  border-radius: 4px;
}

.item-lines {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 0.82rem;
  color: #1e293b;
}

.item-lines li {
  display: flex;
  align-items: center;
  gap: 6px;
}

.qty-pill {
  font-size: 0.72rem;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 4px;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #b45309;
}

.ord-total {
  font-family: var(--font-display);
  font-size: 0.96rem;
  font-weight: 800;
  color: #dc2626;
  white-space: nowrap;
}

.action-group {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  white-space: nowrap;
}

/* Printable Order Slip */
.slip-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  padding-bottom: 14px;
  border-bottom: 1px dashed #cbd5e1;
}

.slip-brand {
  display: block;
  font-size: 0.92rem;
  color: #0f172a;
  margin-bottom: 3px;
}

.slip-header span {
  display: block;
  font-size: 0.76rem;
  color: #64748b;
}

.slip-meta {
  text-align: right;
}

.slip-meta strong {
  display: block;
  font-size: 0.86rem;
  color: #1d4ed8;
}

.slip-customer {
  padding: 12px 14px;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 0.83rem;
  color: #1e293b;
}

.slip-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.82rem;
}

.slip-table th,
.slip-table td {
  padding: 9px 10px;
  border-bottom: 1px solid #e2e8f0;
  text-align: left;
  color: #1e293b;
}

.slip-table th {
  color: #475569;
  background: #f8fafc;
  font-size: 0.72rem;
  text-transform: uppercase;
}

.slip-total-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 10px;
  font-size: 0.95rem;
  color: #0f172a;
}

.slip-total-row strong {
  font-family: var(--font-display);
  font-size: 1.2rem;
  color: #dc2626;
}

@media (max-width: 600px) {
  .slip-header {
    flex-direction: column;
    gap: 8px;
  }
  .slip-meta {
    text-align: left;
  }
}

@media print {
  .no-print {
    display: none !important;
  }
}
</style>
