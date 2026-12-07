<template>
  <div v-if="festiveStore.isFestiveActive" class="festive-system-wrapper">
    <!-- TRANG TRÍ GIÁNG SINH PHONG CÁCH LUXURY CHAMPAGNE GOLD (ĐƯỜNG NÉT KIM LOẠI MẢNH, CHỈ HIỆN Ở 2 MÉP MÀN HÌNH RỘNG) -->
    <div
      v-if="festiveStore.shouldShowDecor && festiveStore.effectiveTheme === 'noel'"
      class="noel-luxury-pendants"
      aria-hidden="true"
    >
      <!-- Bộ dây treo pha lê & sao vàng Champagne bên trái -->
      <svg class="luxury-pendant luxury-pendant-left" viewBox="0 0 150 220" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="goldSilkL" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#d4af37" stop-opacity="0.85" />
            <stop offset="100%" stop-color="#f3dfa2" stop-opacity="0.35" />
          </linearGradient>
          <radialGradient id="champagneOrbL" cx="35%" cy="30%" r="68%">
            <stop offset="0%" stop-color="#fffbeb" />
            <stop offset="45%" stop-color="#e5c158" />
            <stop offset="100%" stop-color="#9a7215" />
          </radialGradient>
          <radialGradient id="velvetRubyL" cx="35%" cy="30%" r="68%">
            <stop offset="0%" stop-color="#fda4af" />
            <stop offset="48%" stop-color="#9f1239" />
            <stop offset="100%" stop-color="#4c0519" />
          </radialGradient>
        </defs>

        <!-- Dây 1: Ngôi sao Bắc Đẩu 8 cánh vàng kim -->
        <g class="lux-sway-slow">
          <line x1="34" y1="0" x2="34" y2="112" stroke="url(#goldSilkL)" stroke-width="0.9" />
          <circle cx="34" cy="48" r="1.6" fill="#d4af37" opacity="0.7" />
          <circle cx="34" cy="82" r="1.3" fill="#e5c158" opacity="0.6" />
          <g transform="translate(34, 128)">
            <path d="M0 -16 L2.4 -3.2 L14 0 L2.4 3.2 L0 16 L-2.4 3.2 L-14 0 L-2.4 -3.2 Z" fill="url(#champagneOrbL)" />
            <path d="M0 -9 L1.6 -1.6 L9 0 L1.6 1.6 L0 9 L-1.6 1.6 L-9 0 L-1.6 -1.6 Z" transform="rotate(45)" fill="#fef3c7" opacity="0.85" />
            <circle cx="0" cy="0" r="2.2" fill="#ffffff" />
          </g>
        </g>

        <!-- Dây 2: Quả châu nhung đỏ rượu vang viền vàng mảnh -->
        <g class="lux-sway-mid">
          <line x1="78" y1="0" x2="78" y2="74" stroke="url(#goldSilkL)" stroke-width="0.85" />
          <rect x="74.5" y="72" width="7" height="3.5" rx="1" fill="#d4af37" />
          <circle cx="78" cy="86" r="10.5" fill="url(#velvetRubyL)" stroke="#e5c158" stroke-width="0.7" />
          <ellipse cx="78" cy="86" rx="10.5" ry="3.2" stroke="#fde68a" stroke-width="0.65" opacity="0.7" />
          <circle cx="74.5" cy="82" r="2" fill="#ffffff" opacity="0.4" />
        </g>

        <!-- Dây 3: Hạt pha lê giọt lệ vàng Champagne -->
        <g class="lux-sway-alt">
          <line x1="116" y1="0" x2="116" y2="48" stroke="url(#goldSilkL)" stroke-width="0.8" />
          <path d="M116 48 L121 57 L116 66 L111 57 Z" fill="url(#champagneOrbL)" stroke="#fef3c7" stroke-width="0.6" />
          <circle cx="116" cy="57" r="1.4" fill="#ffffff" opacity="0.8" />
        </g>
      </svg>

      <!-- Bộ dây treo pha lê & sao vàng Champagne bên phải (đối xứng) -->
      <svg class="luxury-pendant luxury-pendant-right" viewBox="0 0 150 220" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="goldSilkR" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#d4af37" stop-opacity="0.85" />
            <stop offset="100%" stop-color="#f3dfa2" stop-opacity="0.35" />
          </linearGradient>
          <radialGradient id="champagneOrbR" cx="35%" cy="30%" r="68%">
            <stop offset="0%" stop-color="#fffbeb" />
            <stop offset="45%" stop-color="#e5c158" />
            <stop offset="100%" stop-color="#9a7215" />
          </radialGradient>
          <radialGradient id="velvetRubyR" cx="35%" cy="30%" r="68%">
            <stop offset="0%" stop-color="#fda4af" />
            <stop offset="48%" stop-color="#9f1239" />
            <stop offset="100%" stop-color="#4c0519" />
          </radialGradient>
        </defs>

        <g class="lux-sway-mid">
          <line x1="116" y1="0" x2="116" y2="112" stroke="url(#goldSilkR)" stroke-width="0.9" />
          <circle cx="116" cy="48" r="1.6" fill="#d4af37" opacity="0.7" />
          <circle cx="116" cy="82" r="1.3" fill="#e5c158" opacity="0.6" />
          <g transform="translate(116, 128)">
            <path d="M0 -16 L2.4 -3.2 L14 0 L2.4 3.2 L0 16 L-2.4 3.2 L-14 0 L-2.4 -3.2 Z" fill="url(#champagneOrbR)" />
            <path d="M0 -9 L1.6 -1.6 L9 0 L1.6 1.6 L0 9 L-1.6 1.6 L-9 0 L-1.6 -1.6 Z" transform="rotate(45)" fill="#fef3c7" opacity="0.85" />
            <circle cx="0" cy="0" r="2.2" fill="#ffffff" />
          </g>
        </g>

        <g class="lux-sway-slow">
          <line x1="72" y1="0" x2="72" y2="74" stroke="url(#goldSilkR)" stroke-width="0.85" />
          <rect x="68.5" y="72" width="7" height="3.5" rx="1" fill="#d4af37" />
          <circle cx="72" cy="86" r="10.5" fill="url(#velvetRubyR)" stroke="#e5c158" stroke-width="0.7" />
          <ellipse cx="72" cy="86" rx="10.5" ry="3.2" stroke="#fde68a" stroke-width="0.65" opacity="0.7" />
          <circle cx="68.5" cy="82" r="2" fill="#ffffff" opacity="0.4" />
        </g>

        <g class="lux-sway-alt">
          <line x1="34" y1="0" x2="34" y2="48" stroke="url(#goldSilkR)" stroke-width="0.8" />
          <path d="M34 48 L39 57 L34 66 L29 57 Z" fill="url(#champagneOrbR)" stroke="#fef3c7" stroke-width="0.6" />
          <circle cx="34" cy="57" r="1.4" fill="#ffffff" opacity="0.8" />
        </g>
      </svg>
    </div>

    <!-- CANVAS HIỆU ỨNG BỤI VÀNG CHAMPAGNE & TINH THỂ BĂNG MẢNH (ƯU TIÊN 2 BÊN LỀ, KHÔNG CHE CHỮ) -->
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
let lastWindowScrollY = 0
let scrollVelocity = 0

function handleWindowScroll() {
  const currentY = window.scrollY || window.pageYOffset || 0
  const delta = currentY - lastWindowScrollY
  lastWindowScrollY = currentY
  // Tạo quán tính bay ngược nhẹ nhàng theo lực vuốt lên / vuốt xuống (giới hạn biên độ để luôn êm)
  scrollVelocity = Math.max(-10, Math.min(10, scrollVelocity + delta * 0.055))
}

// Phân bổ vị trí X tinh tế cho Noel: ưu tiên 2 bên lề (65%) để vùng chữ trung tâm luôn thoáng, sạch, sang
function pickNoelX() {
  if (canvasWidth >= 1024 && Math.random() < 0.65) {
    const leftSide = Math.random() < 0.5
    const marginWidth = canvasWidth * 0.22
    return leftSide
      ? Math.random() * marginWidth
      : canvasWidth - Math.random() * marginWidth
  }
  return Math.random() * canvasWidth
}

function createParticle(initialSpread = false) {
  const theme = festiveStore.effectiveTheme
  const x = theme === 'noel' ? pickNoelX() : Math.random() * canvasWidth
  const y = initialSpread ? Math.random() * canvasHeight : -16 - Math.random() * 48

  if (theme === 'tet') {
    const isApricot = Math.random() < 0.6
    return {
      type: isApricot ? 'mai' : 'dao',
      x,
      y,
      size: Math.random() * 8 + 10,
      speedY: Math.random() * 1.1 + 0.7,
      speedX: Math.random() * 1.2 - 0.6,
      rotation: Math.random() * 360,
      rotSpeed: (Math.random() - 0.5) * 2.2,
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: Math.random() * 0.035 + 0.02,
      opacity: Math.random() * 0.3 + 0.68
    }
  } else if (theme === 'noel') {
    // Phong cách Luxury Champagne Gold & Platinum Frost:
    // 50% Hạt ánh kim Champagne Gold Bokeh rơi siêu chậm
    // 30% Tinh thể tuyết nét mảnh bạc bạch kim (filigree)
    // 20% Tia sáng kim cương 4 cánh vàng Champagne lấp lánh nhẹ
    const roll = Math.random()
    if (roll < 0.5) {
      const size = Math.random() * 3.8 + 2.2 // 2.2px - 6px
      return {
        type: 'goldBokeh',
        x,
        y,
        size,
        speedY: 0.32 + (size / 6) * 0.45,
        speedX: Math.random() * 0.35 - 0.175,
        rotation: 0,
        rotSpeed: 0,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: Math.random() * 0.022 + 0.012,
        opacity: Math.random() * 0.32 + 0.38
      }
    } else if (roll < 0.8) {
      const size = Math.random() * 4.5 + 5.5 // 5.5px - 10px mảnh thanh thoát
      return {
        type: 'platinumFrost',
        x,
        y,
        size,
        speedY: 0.38 + (size / 10) * 0.42,
        speedX: Math.random() * 0.36 - 0.18,
        rotation: Math.random() * 360,
        rotSpeed: (Math.random() - 0.5) * 0.8,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: Math.random() * 0.02 + 0.01,
        opacity: Math.random() * 0.28 + 0.38
      }
    } else {
      const size = Math.random() * 3.8 + 4.2 // 4.2px - 8px
      return {
        type: 'goldGlint',
        x,
        y,
        size,
        speedY: Math.random() * 0.4 + 0.28,
        speedX: Math.random() * 0.3 - 0.15,
        rotation: Math.random() * 45,
        rotSpeed: (Math.random() - 0.5) * 0.6,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: Math.random() * 0.045 + 0.025,
        opacity: Math.random() * 0.3 + 0.55
      }
    }
  } else {
    const colors = ['#d4af37', '#b91c1c', '#1e3a8a', '#f59e0b', '#0f766e']
    return {
      type: 'confetti',
      x,
      y,
      color: colors[Math.floor(Math.random() * colors.length)],
      width: Math.random() * 5 + 5,
      height: Math.random() * 7 + 8,
      speedY: Math.random() * 1.6 + 1.0,
      speedX: Math.random() * 1.2 - 0.6,
      rotation: Math.random() * 360,
      rotSpeed: (Math.random() - 0.5) * 3.2,
      tilt: Math.random() * 10,
      tiltSpeed: Math.random() * 0.07 + 0.03,
      opacity: Math.random() * 0.3 + 0.65
    }
  }
}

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
    ctx.beginPath()
    ctx.arc(Math.cos(angle) * r, Math.sin(angle) * r, r * 0.8, 0, Math.PI * 2)
    ctx.fillStyle = petalColor
    ctx.fill()
  }

  ctx.beginPath()
  ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2)
  ctx.fillStyle = centerColor
  ctx.fill()
  ctx.restore()
}

// Hạt ánh kim Champagne Gold Bokeh mềm mịn
function drawGoldBokeh(ctx, p) {
  ctx.save()
  ctx.translate(p.x, p.y)
  const pulse = 0.72 + 0.28 * Math.sin(p.wobble * 1.5)
  ctx.globalAlpha = p.opacity * pulse

  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size)
  grad.addColorStop(0, '#fffbeb')
  grad.addColorStop(0.45, 'rgba(212, 175, 55, 0.85)')
  grad.addColorStop(1, 'rgba(212, 175, 55, 0)')

  ctx.beginPath()
  ctx.arc(0, 0, p.size, 0, Math.PI * 2)
  ctx.fillStyle = grad
  ctx.fill()
  ctx.restore()
}

// Tinh thể băng bạch kim nét siêu mảnh (không bị thô hay xanh chói)
function drawPlatinumFrost(ctx, p) {
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate((p.rotation * Math.PI) / 180)
  ctx.globalAlpha = p.opacity

  ctx.strokeStyle = '#94a3b8'
  ctx.lineWidth = 0.85
  ctx.lineCap = 'round'

  for (let i = 0; i < 6; i++) {
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, p.size)
    ctx.moveTo(0, p.size * 0.55)
    ctx.lineTo(p.size * 0.24, p.size * 0.78)
    ctx.moveTo(0, p.size * 0.55)
    ctx.lineTo(-p.size * 0.24, p.size * 0.78)
    ctx.stroke()
    ctx.rotate(Math.PI / 3)
  }

  ctx.beginPath()
  ctx.arc(0, 0, 1.1, 0, Math.PI * 2)
  ctx.fillStyle = '#d4af37'
  ctx.fill()
  ctx.restore()
}

// Tia sáng kim cương 4 cánh vàng Champagne thanh mảnh
function drawGoldGlint(ctx, p) {
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate((p.rotation * Math.PI) / 180)
  const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(p.wobble * 2.2))
  ctx.globalAlpha = p.opacity * twinkle

  const r = p.size
  const inner = r * 0.18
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
  ctx.fillStyle = '#c9a227'
  ctx.fill()

  ctx.beginPath()
  ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2)
  ctx.fillStyle = '#fffbeb'
  ctx.fill()
  ctx.restore()
}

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

function loop() {
  if (!canvasRef.value) return
  const ctx = canvasRef.value.getContext('2d')
  if (!ctx) return

  ctx.clearRect(0, 0, canvasWidth, canvasHeight)

  // Giảm dần quán tính cuộn trang mỗi khung hình để hạt bay êm như không trọng lực
  const parallaxShift = scrollVelocity
  scrollVelocity *= 0.9

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i]
    const depthFactor = p.type === 'goldBokeh' ? 0.55 : (p.type === 'goldGlint' ? 0.85 : 0.7)

    p.wobble = (p.wobble || 0) + (p.wobbleSpeed || 0.025)
    p.x += p.speedX + Math.sin(p.wobble) * 0.35
    p.y += p.speedY - parallaxShift * depthFactor
    p.rotation += p.rotSpeed + parallaxShift * 0.12

    if (p.type === 'confetti') {
      p.tilt += p.tiltSpeed
    }

    if (p.type === 'mai' || p.type === 'dao') {
      drawFlower(ctx, p)
    } else if (p.type === 'goldBokeh') {
      drawGoldBokeh(ctx, p)
    } else if (p.type === 'platinumFrost') {
      drawPlatinumFrost(ctx, p)
    } else if (p.type === 'goldGlint') {
      drawGoldGlint(ctx, p)
    } else if (p.type === 'confetti') {
      drawConfetti(ctx, p)
    }

    if (p.y > canvasHeight + 24) {
      particles[i] = createParticle(false)
    } else if (p.y < -48) {
      // Khi vuốt xuống mạnh làm hạt trôi lên mép trên, tái sinh êm từ mép dưới tạo cảm giác 3D liên tục
      particles[i] = createParticle(false)
      particles[i].y = canvasHeight + 12
    } else if (p.x < -30 || p.x > canvasWidth + 30) {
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

  // Mật độ vừa phải, thanh lịch (Mobile 20 hạt, Desktop 38 hạt)
  const count = canvasWidth < 768 ? 20 : 38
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
  lastWindowScrollY = window.scrollY || 0
  window.addEventListener('resize', handleResize)
  window.addEventListener('scroll', handleWindowScroll, { passive: true })
  document.addEventListener('visibilitychange', handleVisibilityChange)
  setTimeout(() => {
    initCanvas()
  }, 80)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('scroll', handleWindowScroll)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  stopCanvas()
})
</script>

<style scoped>
.festive-system-wrapper {
  pointer-events: none;
}

.festive-canvas {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  z-index: 40;
  pointer-events: none;
  opacity: 0.88;
}

/* DÂY TREO SAO & PHA LÊ CHAMPAGNE GOLD THANH LỊCH Ở 2 MÉP MÀN HÌNH RỘNG */
.noel-luxury-pendants {
  position: fixed;
  top: 34px;
  left: 0;
  right: 0;
  z-index: 108;
  pointer-events: none;
  display: none;
}

@media (min-width: 1420px) {
  .noel-luxury-pendants {
    display: block;
  }
}

.luxury-pendant {
  position: fixed;
  top: 34px;
  width: 145px;
  height: auto;
  pointer-events: none;
  filter: drop-shadow(0 8px 14px rgba(154, 114, 21, 0.16));
}

.luxury-pendant-left {
  left: 6px;
}

.luxury-pendant-right {
  right: 6px;
}

.lux-sway-slow {
  transform-origin: 50% 0%;
  animation: luxPendulum 5.2s ease-in-out infinite;
}

.lux-sway-mid {
  transform-origin: 50% 0%;
  animation: luxPendulum 4.4s ease-in-out infinite reverse;
}

.lux-sway-alt {
  transform-origin: 50% 0%;
  animation: luxPendulum 6s ease-in-out infinite;
}

@keyframes luxPendulum {
  0%, 100% {
    transform: rotate(-1.6deg);
  }
  50% {
    transform: rotate(1.6deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .lux-sway-slow,
  .lux-sway-mid,
  .lux-sway-alt {
    animation: none;
  }
}
</style>
