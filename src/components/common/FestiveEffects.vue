<template>
  <div v-if="festiveStore.isFestiveActive" class="festive-system-wrapper">
    <!-- TRANG TRÍ GÓC GIÁNG SINH (CÀNH THÔNG, LÁ NHỰA RUỒI & QUẢ CHÂU ĐỎ VÀNG - CHỈ HIỆN TRÊN MÀN HÌNH RỘNG ĐỂ KHÔNG CHE NỘI DUNG) -->
    <div
      v-if="festiveStore.shouldShowDecor && festiveStore.effectiveTheme === 'noel'"
      class="noel-corner-decor"
      aria-hidden="true"
    >
      <!-- Cành thông & quả châu góc trên trái -->
      <svg class="noel-garland noel-garland-left" viewBox="0 0 210 150" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="baubleRedL" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stop-color="#fca5a5" />
            <stop offset="45%" stop-color="#dc2626" />
            <stop offset="100%" stop-color="#7f1d1d" />
          </radialGradient>
          <radialGradient id="baubleGoldL" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stop-color="#fef08a" />
            <stop offset="45%" stop-color="#f59e0b" />
            <stop offset="100%" stop-color="#92400e" />
          </radialGradient>
        </defs>
        <!-- Cành thông xanh phủ tuyết nhẹ -->
        <path d="M-8 -4 C38 8, 92 14, 152 6" stroke="#14532d" stroke-width="11" stroke-linecap="round" />
        <path d="M-4 8 C24 30, 56 42, 92 38" stroke="#166534" stroke-width="8" stroke-linecap="round" />
        <path d="M18 0 C54 20, 108 26, 178 12" stroke="#15803d" stroke-width="6" stroke-linecap="round" opacity="0.9" />
        <path d="M10 10 C42 22, 86 24, 140 12" stroke="#e0f2fe" stroke-width="2" stroke-linecap="round" stroke-dasharray="6 9" opacity="0.85" />
        <!-- Quả thông/chùm quả đỏ nhựa ruồi -->
        <circle cx="46" cy="24" r="5" fill="#dc2626" />
        <circle cx="55" cy="27" r="4.5" fill="#ef4444" />
        <circle cx="50" cy="18" r="4.2" fill="#b91c1c" />
        <circle cx="44" cy="22" r="1.3" fill="#fecaca" />
        <circle cx="54" cy="25" r="1.2" fill="#fecaca" />
        <!-- Dây treo quả châu đỏ -->
        <g class="bauble-sway-1">
          <line x1="88" y1="20" x2="88" y2="66" stroke="#eab308" stroke-width="1.6" />
          <rect x="83" y="64" width="10" height="5" rx="1.5" fill="#f59e0b" />
          <circle cx="88" cy="83" r="15" fill="url(#baubleRedL)" />
          <path d="M76 80 Q88 87 100 80" stroke="#fde047" stroke-width="1.5" fill="none" opacity="0.85" />
          <circle cx="83" cy="77" r="3" fill="#ffffff" opacity="0.45" />
        </g>
        <!-- Dây treo quả châu vàng nhỏ -->
        <g class="bauble-sway-2">
          <line x1="136" y1="14" x2="136" y2="48" stroke="#f59e0b" stroke-width="1.4" />
          <rect x="132" y="46" width="8" height="4" rx="1.2" fill="#b45309" />
          <circle cx="136" cy="60" r="11" fill="url(#baubleGoldL)" />
          <circle cx="132" cy="56" r="2.2" fill="#ffffff" opacity="0.55" />
        </g>
        <!-- Ngôi sao nhỏ lấp lánh -->
        <path d="M32 54 L34 60 L40 62 L34 64 L32 70 L30 64 L24 62 L30 60 Z" fill="#f59e0b" class="star-twinkle" />
      </svg>

      <!-- Cành thông & quả châu góc trên phải (đối xứng) -->
      <svg class="noel-garland noel-garland-right" viewBox="0 0 210 150" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="baubleRedR" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stop-color="#fca5a5" />
            <stop offset="45%" stop-color="#dc2626" />
            <stop offset="100%" stop-color="#7f1d1d" />
          </radialGradient>
          <radialGradient id="baubleGoldR" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stop-color="#fef08a" />
            <stop offset="45%" stop-color="#f59e0b" />
            <stop offset="100%" stop-color="#92400e" />
          </radialGradient>
        </defs>
        <path d="M218 -4 C172 8, 118 14, 58 6" stroke="#14532d" stroke-width="11" stroke-linecap="round" />
        <path d="M214 8 C186 30, 154 42, 118 38" stroke="#166534" stroke-width="8" stroke-linecap="round" />
        <path d="M192 0 C156 20, 102 26, 32 12" stroke="#15803d" stroke-width="6" stroke-linecap="round" opacity="0.9" />
        <path d="M200 10 C168 22, 124 24, 70 12" stroke="#e0f2fe" stroke-width="2" stroke-linecap="round" stroke-dasharray="6 9" opacity="0.85" />
        <circle cx="164" cy="24" r="5" fill="#dc2626" />
        <circle cx="155" cy="27" r="4.5" fill="#ef4444" />
        <circle cx="160" cy="18" r="4.2" fill="#b91c1c" />
        <circle cx="166" cy="22" r="1.3" fill="#fecaca" />
        <g class="bauble-sway-2">
          <line x1="122" y1="20" x2="122" y2="66" stroke="#eab308" stroke-width="1.6" />
          <rect x="117" y="64" width="10" height="5" rx="1.5" fill="#f59e0b" />
          <circle cx="122" cy="83" r="15" fill="url(#baubleRedR)" />
          <path d="M110 80 Q122 87 134 80" stroke="#fde047" stroke-width="1.5" fill="none" opacity="0.85" />
          <circle cx="117" cy="77" r="3" fill="#ffffff" opacity="0.45" />
        </g>
        <g class="bauble-sway-1">
          <line x1="74" y1="14" x2="74" y2="48" stroke="#f59e0b" stroke-width="1.4" />
          <rect x="70" y="46" width="8" height="4" rx="1.2" fill="#b45309" />
          <circle cx="74" cy="60" r="11" fill="url(#baubleGoldR)" />
          <circle cx="70" cy="56" r="2.2" fill="#ffffff" opacity="0.55" />
        </g>
        <path d="M178 54 L180 60 L186 62 L180 64 L178 70 L176 64 L170 62 L176 60 Z" fill="#f59e0b" class="star-twinkle" />
      </svg>
    </div>

    <!-- CANVAS HIỆU ỨNG RƠI HẠT SẮC NÉT (HOA MAI / ĐÀO / TUYẾT XANH BĂNG & SAO VÀNG / CONFETTI) -->
    <canvas
      v-show="festiveStore.shouldShowFalling"
      ref="canvasRef"
      class="festive-canvas"
      aria-hidden="true"
    ></canvas>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { useFestiveStore } from '../../stores/festiveStore'

const festiveStore = useFestiveStore()
const canvasRef = ref(null)

let animationFrameId = null
let particles = []
let canvasWidth = 0
let canvasHeight = 0
let dpr = 1

// Khởi tạo hạt theo chủ đề (initialSpread = true giúp hạt hiện ngay trên màn hình khi vừa mở trang)
function createParticle(initialSpread = false) {
  const theme = festiveStore.effectiveTheme
  const x = Math.random() * canvasWidth
  const y = initialSpread ? Math.random() * canvasHeight : -20 - Math.random() * 60

  if (theme === 'tet') {
    const isApricot = Math.random() < 0.6
    return {
      type: isApricot ? 'mai' : 'dao',
      x,
      y,
      size: Math.random() * 8 + 10,
      speedY: Math.random() * 1.2 + 0.8,
      speedX: Math.random() * 1.4 - 0.7,
      rotation: Math.random() * 360,
      rotSpeed: (Math.random() - 0.5) * 2.5,
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: Math.random() * 0.04 + 0.02,
      opacity: Math.random() * 0.3 + 0.7
    }
  } else if (theme === 'noel') {
    // 55% Bông tuyết tinh thể 6 cánh xanh băng rõ nét trên nền trắng,
    // 30% Bông tuyết tròn viền xanh băng mềm mại,
    // 15% Ngôi sao / kim tuyến Giáng Sinh vàng kim & đỏ ruby
    const roll = Math.random()
    if (roll < 0.55) {
      const crystalPalettes = ['#0284c7', '#0ea5e9', '#38bdf8', '#2563eb']
      const size = Math.random() * 8 + 8 // 8px - 16px rõ nét
      return {
        type: 'crystal',
        x,
        y,
        size,
        color: crystalPalettes[Math.floor(Math.random() * crystalPalettes.length)],
        speedY: 0.65 + (size / 16) * 0.9,
        speedX: Math.random() * 0.7 - 0.35,
        rotation: Math.random() * 360,
        rotSpeed: (Math.random() - 0.5) * 1.4,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: Math.random() * 0.025 + 0.015,
        opacity: Math.random() * 0.28 + 0.62
      }
    } else if (roll < 0.85) {
      const size = Math.random() * 4.5 + 3.5 // 3.5px - 8px
      return {
        type: 'snow',
        x,
        y,
        size,
        speedY: 0.55 + (size / 8) * 0.85,
        speedX: Math.random() * 0.6 - 0.3,
        rotation: 0,
        rotSpeed: 0,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: Math.random() * 0.03 + 0.015,
        opacity: Math.random() * 0.3 + 0.6
      }
    } else {
      const starColors = ['#f59e0b', '#eab308', '#dc2626']
      const size = Math.random() * 5 + 6 // 6px - 11px
      return {
        type: 'sparkle',
        x,
        y,
        size,
        color: starColors[Math.floor(Math.random() * starColors.length)],
        speedY: Math.random() * 0.8 + 0.6,
        speedX: Math.random() * 0.6 - 0.3,
        rotation: Math.random() * 360,
        rotSpeed: (Math.random() - 0.5) * 2.2,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: Math.random() * 0.05 + 0.03,
        opacity: Math.random() * 0.25 + 0.7
      }
    }
  } else {
    const colors = ['#f59e0b', '#ef4444', '#3b82f6', '#10b981', '#ec4899', '#8b5cf6']
    return {
      type: 'confetti',
      x,
      y,
      color: colors[Math.floor(Math.random() * colors.length)],
      width: Math.random() * 6 + 6,
      height: Math.random() * 8 + 10,
      speedY: Math.random() * 2 + 1.2,
      speedX: Math.random() * 1.6 - 0.8,
      rotation: Math.random() * 360,
      rotSpeed: (Math.random() - 0.5) * 4,
      tilt: Math.random() * 10,
      tiltSpeed: Math.random() * 0.08 + 0.04,
      opacity: Math.random() * 0.3 + 0.7
    }
  }
}

// Vẽ hoa mai vàng hoặc hoa đào hồng
function drawFlower(ctx, p) {
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate((p.rotation * Math.PI) / 180)
  ctx.globalAlpha = p.opacity

  const isMai = p.type === 'mai'
  const petalColor = isMai ? '#facc15' : '#f472b6'
  const centerColor = isMai ? '#ea580c' : '#e11d48'
  const r = p.size * 0.42

  for (let i = 0; i < 5; i++) {
    const angle = (i * 2 * Math.PI) / 5
    const px = Math.cos(angle) * r
    const py = Math.sin(angle) * r
    ctx.beginPath()
    ctx.arc(px, py, r * 0.8, 0, Math.PI * 2)
    ctx.fillStyle = petalColor
    ctx.fill()
  }

  ctx.beginPath()
  ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2)
  ctx.fillStyle = centerColor
  ctx.fill()

  ctx.restore()
}

// Vẽ bông tuyết tròn viền xanh băng (nổi bật rõ trên nền trắng lẫn nền tối)
function drawSnow(ctx, p) {
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.globalAlpha = p.opacity

  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size)
  grad.addColorStop(0, '#ffffff')
  grad.addColorStop(0.5, 'rgba(186, 230, 253, 0.95)')
  grad.addColorStop(0.85, 'rgba(56, 189, 248, 0.55)')
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)')

  ctx.beginPath()
  ctx.arc(0, 0, p.size, 0, Math.PI * 2)
  ctx.fillStyle = grad
  ctx.fill()

  ctx.restore()
}

// Vẽ cánh hoa tuyết tinh thể 6 nhánh sắc nét (có ánh xanh băng + tâm sáng trắng)
function drawCrystal(ctx, p) {
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate((p.rotation * Math.PI) / 180)
  ctx.globalAlpha = p.opacity

  ctx.strokeStyle = p.color || '#0ea5e9'
  ctx.lineWidth = p.size > 11 ? 1.8 : 1.4
  ctx.lineCap = 'round'

  for (let i = 0; i < 6; i++) {
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, p.size)
    // Nhánh phụ chữ V thứ nhất
    ctx.moveTo(0, p.size * 0.45)
    ctx.lineTo(p.size * 0.26, p.size * 0.68)
    ctx.moveTo(0, p.size * 0.45)
    ctx.lineTo(-p.size * 0.26, p.size * 0.68)
    // Nhánh phụ chữ V thứ hai gần đỉnh
    ctx.moveTo(0, p.size * 0.72)
    ctx.lineTo(p.size * 0.2, p.size * 0.9)
    ctx.moveTo(0, p.size * 0.72)
    ctx.lineTo(-p.size * 0.2, p.size * 0.9)
    ctx.stroke()
    ctx.rotate(Math.PI / 3)
  }

  // Tâm tinh thể sáng nổi bật
  ctx.beginPath()
  ctx.arc(0, 0, p.size * 0.16, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.lineWidth = 1
  ctx.strokeStyle = p.color || '#0ea5e9'
  ctx.stroke()

  ctx.restore()
}

// Vẽ ngôi sao 4 cánh kim tuyến Giáng Sinh (vàng kim / đỏ ruby)
function drawSparkle(ctx, p) {
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate((p.rotation * Math.PI) / 180)
  const twinkle = 0.65 + 0.35 * Math.sin(p.wobble * 2)
  ctx.globalAlpha = p.opacity * twinkle

  const r = p.size
  const inner = r * 0.28
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : inner
    const ang = (i * Math.PI) / 4
    const px = Math.cos(ang) * rad
    const py = Math.sin(ang) * rad
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fillStyle = p.color || '#f59e0b'
  ctx.fill()

  ctx.restore()
}

// Vẽ confetti
function drawConfetti(ctx, p) {
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate((p.rotation * Math.PI) / 180)
  ctx.globalAlpha = p.opacity

  ctx.fillStyle = p.color
  const curWidth = p.width * Math.cos(p.tilt)
  ctx.fillRect(-curWidth / 2, -p.height / 2, curWidth, p.height)

  ctx.restore()
}

// Vòng lặp render canvas 60fps
function loop() {
  if (!canvasRef.value) return

  const ctx = canvasRef.value.getContext('2d')
  if (!ctx) return

  ctx.clearRect(0, 0, canvasWidth, canvasHeight)

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i]

    p.wobble = (p.wobble || 0) + (p.wobbleSpeed || 0.03)
    p.x += p.speedX + Math.sin(p.wobble) * 0.75
    p.y += p.speedY
    p.rotation += p.rotSpeed

    if (p.type === 'confetti') {
      p.tilt += p.tiltSpeed
    }

    if (p.type === 'mai' || p.type === 'dao') {
      drawFlower(ctx, p)
    } else if (p.type === 'snow') {
      drawSnow(ctx, p)
    } else if (p.type === 'crystal') {
      drawCrystal(ctx, p)
    } else if (p.type === 'sparkle') {
      drawSparkle(ctx, p)
    } else if (p.type === 'confetti') {
      drawConfetti(ctx, p)
    }

    if (p.y > canvasHeight + 24 || p.x < -36 || p.x > canvasWidth + 36) {
      particles[i] = createParticle(false)
    }
  }

  animationFrameId = requestAnimationFrame(loop)
}

function handleResize() {
  if (!canvasRef.value) return
  canvasWidth = window.innerWidth
  canvasHeight = window.innerHeight
  dpr = Math.min(window.devicePixelRatio || 1, 2)

  canvasRef.value.width = Math.floor(canvasWidth * dpr)
  canvasRef.value.height = Math.floor(canvasHeight * dpr)

  const ctx = canvasRef.value.getContext('2d')
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  // Mobile 24 hạt, Desktop 48 hạt: rõ ràng, sinh động nhưng vẫn siêu nhẹ GPU
  const count = canvasWidth < 768 ? 24 : 48
  particles = Array.from({ length: count }, () => createParticle(true))
}

function handleVisibilityChange() {
  if (document.hidden) {
    stopCanvas()
  } else if (festiveStore.shouldShowFalling && !animationFrameId) {
    animationFrameId = requestAnimationFrame(loop)
  }
}

function initCanvas() {
  if (!canvasRef.value) return
  handleResize()
  if (animationFrameId) cancelAnimationFrame(animationFrameId)
  if (festiveStore.shouldShowFalling) {
    animationFrameId = requestAnimationFrame(loop)
  }
}

function stopCanvas() {
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId)
    animationFrameId = null
  }
  if (canvasRef.value) {
    const ctx = canvasRef.value.getContext('2d')
    if (ctx) ctx.clearRect(0, 0, canvasWidth, canvasHeight)
  }
}

watch(
  () => [festiveStore.shouldShowFalling, festiveStore.effectiveTheme],
  ([shouldShow]) => {
    if (shouldShow) {
      handleResize()
      if (!animationFrameId) {
        animationFrameId = requestAnimationFrame(loop)
      }
    } else {
      stopCanvas()
    }
  }
)

onMounted(() => {
  window.addEventListener('resize', handleResize)
  document.addEventListener('visibilitychange', handleVisibilityChange)

  setTimeout(() => {
    initCanvas()
  }, 80)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  stopCanvas()
})
</script>

<style scoped>
.festive-system-wrapper {
  pointer-events: none;
}

/* CANVAS HIỆU ỨNG RƠI HẠT RÕ NÉT (KHÔNG CHE CHỮ, KHÔNG CẢN TRỞ CLICK) */
.festive-canvas {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  z-index: 105;
  pointer-events: none;
  opacity: 0.92;
}

/* CÀNH THÔNG & QUẢ CHÂU GIÁNG SINH 2 GÓC TRÊN */
.noel-corner-decor {
  position: fixed;
  top: 34px;
  left: 0;
  right: 0;
  z-index: 110;
  pointer-events: none;
  display: none;
}

@media (min-width: 1360px) {
  .noel-corner-decor {
    display: block;
  }
}

.noel-garland {
  position: fixed;
  top: 32px;
  width: 190px;
  height: auto;
  pointer-events: none;
  filter: drop-shadow(0 6px 12px rgba(15, 23, 42, 0.14));
}

.noel-garland-left {
  left: 0;
}

.noel-garland-right {
  right: 0;
}

.bauble-sway-1 {
  transform-origin: 88px 20px;
  animation: baubleSway 3.6s ease-in-out infinite;
}

.noel-garland-right .bauble-sway-1 {
  transform-origin: 74px 14px;
}

.bauble-sway-2 {
  transform-origin: 136px 14px;
  animation: baubleSway 4.2s ease-in-out infinite reverse;
}

.noel-garland-right .bauble-sway-2 {
  transform-origin: 122px 20px;
}

.star-twinkle {
  animation: starTwinkle 2.2s ease-in-out infinite;
}

@keyframes baubleSway {
  0%, 100% {
    transform: rotate(-3deg);
  }
  50% {
    transform: rotate(3deg);
  }
}

@keyframes starTwinkle {
  0%, 100% {
    opacity: 0.45;
  }
  50% {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .bauble-sway-1,
  .bauble-sway-2,
  .star-twinkle {
    animation: none;
  }
}
</style>
