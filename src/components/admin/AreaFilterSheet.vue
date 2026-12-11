<template>
  <Teleport to="body">
    <Transition name="area-sheet-fade">
      <div v-if="open" class="xsm-area-backdrop" @click.self="emit('close')">
        <div class="xsm-area-sheet" role="dialog" aria-modal="true" aria-label="Chọn khu vực khách hàng">
          <div class="xsm-area-handle" @click="emit('close')">
            <span></span>
          </div>

          <div class="xsm-area-head">
            <div>
              <h3>Lọc theo khu vực</h3>
              <small>{{ options.length }} khu vực có khách hàng</small>
            </div>
            <button type="button" class="xsm-area-close" @click="emit('close')" aria-label="Đóng">
              <AdminIcon name="x" :size="18" />
            </button>
          </div>

          <div class="xsm-area-search-wrap">
            <AdminIcon name="search" :size="16" class="xsm-area-search-ico" />
            <input
              v-model="query"
              type="search"
              placeholder="Tìm tỉnh / thành phố..."
              aria-label="Tìm khu vực"
            />
            <button v-if="query" type="button" class="xsm-area-clear" @click="query = ''">✕</button>
          </div>

          <div class="xsm-area-scroll">
            <button
              type="button"
              :class="['xsm-area-all-btn', { active: modelValue === 'ALL' }]"
              @click="pick('ALL')"
            >
              <span class="xsm-area-all-left">
                <AdminIcon name="globe" :size="16" />
                <span>Tất cả khu vực</span>
              </span>
              <strong>{{ totalCount }}</strong>
            </button>

            <div v-if="filteredOptions.length > 0" class="xsm-area-grid">
              <button
                v-for="item in filteredOptions"
                :key="item.key"
                type="button"
                :class="['xsm-area-chip', { active: modelValue === item.key }]"
                @click="pick(item.key)"
              >
                <span class="xsm-area-name">{{ item.label }}</span>
                <span class="xsm-area-cnt">{{ item.count }}</span>
              </button>
            </div>

            <div v-else class="xsm-area-empty">
              Không tìm thấy khu vực phù hợp với "{{ query }}".
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { normalizeVietnamText } from '../../../server/vietnamProvinces.js'
import AdminIcon from './AdminIcon.vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  modelValue: { type: String, default: 'ALL' },
  options: { type: Array, default: () => [] },
  totalCount: { type: Number, default: 0 }
})

const emit = defineEmits(['update:modelValue', 'close'])
const query = ref('')

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) query.value = ''
  }
)

const filteredOptions = computed(() => {
  const q = normalizeVietnamText(query.value)
  if (!q) return props.options
  return props.options.filter(item => normalizeVietnamText(item.label).includes(q))
})

const pick = (key) => {
  emit('update:modelValue', key)
  emit('close')
}
</script>

<style scoped>
.xsm-area-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2600;
  background: rgba(11, 19, 32, 0.52);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.xsm-area-sheet {
  width: 100%;
  max-width: 520px;
  max-height: 82dvh;
  background: #f2f5f8;
  border-radius: 26px 26px 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 -16px 48px rgba(11, 19, 32, 0.25);
  padding-bottom: env(safe-area-inset-bottom, 0px);
}

.xsm-area-handle {
  display: flex;
  justify-content: center;
  padding: 10px 0 6px;
  background: #ffffff;
  cursor: pointer;
}

.xsm-area-handle span {
  width: 38px;
  height: 4px;
  border-radius: 999px;
  background: #cbd5e1;
}

.xsm-area-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 16px 12px;
  background: #ffffff;
}

.xsm-area-head h3 {
  margin: 0;
  font-size: 1rem;
  font-weight: 800;
  color: #0f172a;
}

.xsm-area-head small {
  display: block;
  margin-top: 2px;
  font-size: 0.74rem;
  color: #64748b;
}

.xsm-area-close {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: none;
  background: #f1f5f9;
  color: #475569;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.xsm-area-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
  padding: 0 16px 12px;
  background: #ffffff;
  border-bottom: 1px solid #edf1f6;
}

.xsm-area-search-ico {
  position: absolute;
  left: 30px;
  color: #00948d;
  pointer-events: none;
}

.xsm-area-search-wrap input {
  width: 100%;
  height: 42px;
  padding: 0 36px 0 38px;
  border-radius: 999px;
  border: 1.5px solid transparent;
  background: #f2f5f8;
  font-size: 0.9rem;
  color: #0f172a;
  outline: none;
}

.xsm-area-search-wrap input:focus {
  background: #ffffff;
  border-color: #00b1a9;
}

.xsm-area-clear {
  position: absolute;
  right: 26px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: none;
  background: #e2e8f0;
  color: #475569;
  font-size: 0.72rem;
  cursor: pointer;
}

.xsm-area-scroll {
  flex: 1;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 14px 16px 22px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.xsm-area-all-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: 46px;
  padding: 0 15px;
  border-radius: 15px;
  border: none;
  background: #ffffff;
  color: #0f172a;
  font-size: 0.86rem;
  font-weight: 800;
  box-shadow: 0 3px 12px rgba(15, 23, 42, 0.04);
  cursor: pointer;
}

.xsm-area-all-left {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.xsm-area-all-btn.active {
  background: linear-gradient(135deg, #00c2b9 0%, #00918a 100%);
  color: #ffffff;
  box-shadow: 0 6px 16px rgba(0, 177, 169, 0.28);
}

.xsm-area-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}

.xsm-area-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-height: 44px;
  padding: 8px 12px;
  border-radius: 14px;
  border: none;
  background: #ffffff;
  color: #1e293b;
  font-size: 0.82rem;
  font-weight: 700;
  text-align: left;
  box-shadow: 0 3px 10px rgba(15, 23, 42, 0.04);
  cursor: pointer;
}

.xsm-area-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.xsm-area-cnt {
  font-size: 0.72rem;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #475569;
  flex-shrink: 0;
}

.xsm-area-chip.active {
  background: #00b1a9;
  color: #ffffff;
  box-shadow: 0 5px 14px rgba(0, 177, 169, 0.28);
}

.xsm-area-chip.active .xsm-area-cnt {
  background: rgba(255, 255, 255, 0.24);
  color: #ffffff;
}

.xsm-area-empty {
  text-align: center;
  padding: 28px 14px;
  color: #64748b;
  font-size: 0.84rem;
}

.area-sheet-fade-enter-active,
.area-sheet-fade-leave-active {
  transition: opacity 0.2s ease;
}

.area-sheet-fade-enter-active .xsm-area-sheet,
.area-sheet-fade-leave-active .xsm-area-sheet {
  transition: transform 0.25s cubic-bezier(0.2, 0.85, 0.25, 1);
}

.area-sheet-fade-enter-from,
.area-sheet-fade-leave-to {
  opacity: 0;
}

.area-sheet-fade-enter-from .xsm-area-sheet,
.area-sheet-fade-leave-to .xsm-area-sheet {
  transform: translateY(100%);
}
</style>
