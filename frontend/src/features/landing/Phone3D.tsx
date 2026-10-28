import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Slide } from './content'

const FONT = '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, sans-serif'

/** Draws a business's booking page onto the phone screen (780×1640, the screen's aspect). */
function drawScreen(g: CanvasRenderingContext2D, s: Slide) {
  const rr = (x: number, y: number, w: number, h: number, r: number, fill?: string, stroke?: string) => {
    g.beginPath()
    g.roundRect(x, y, w, h, r)
    if (fill) { g.fillStyle = fill; g.fill() }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = 4; g.stroke() }
  }
  const text = (t: string, x: number, y: number, font: string, color: string) => {
    g.font = `${font} ${FONT}`
    g.fillStyle = color
    g.fillText(t, x, y)
  }
  g.fillStyle = '#FFFFFF'
  g.fillRect(0, 0, 780, 1640)
  const head = g.createLinearGradient(0, 0, 780, 420)
  head.addColorStop(0, '#5B5BD6')
  head.addColorStop(1, s.color)
  g.fillStyle = head
  g.fillRect(0, 0, 780, 420)
  text(`slotease.app/${s.slug}`, 50, 200, '600 30px', 'rgba(255,255,255,.85)')
  text(s.name, 50, 290, '800 64px', '#FFFFFF')
  text(s.hours, 50, 350, '500 32px', 'rgba(255,255,255,.9)')

  text('CHOOSE A SERVICE', 50, 500, '800 30px', '#4B4B63')
  s.services.forEach(([name, price], i) => {
    const y = 530 + i * 125
    rr(50, y, 680, 105, 26, i === 0 ? '#EEEDFF' : '#FFFFFF', i === 0 ? '#5B5BD6' : '#E6E5EE')
    text(name, 85, y + 65, '700 34px', '#252538')
    g.textAlign = 'right'
    text(price, 700, y + 65, '700 34px', '#252538')
    g.textAlign = 'left'
  })

  text('PICK A TIME', 50, 960, '800 30px', '#4B4B63')
  s.times.forEach((t, i) => {
    const x = 50 + (i % 3) * 232
    const y = 990 + Math.floor(i / 3) * 120
    const on = t === s.picked
    rr(x, y, 212, 98, 24, on ? '#5B5BD6' : '#FFFFFF', on ? undefined : '#E6E5EE')
    g.textAlign = 'center'
    text(t, x + 106, y + 62, '700 38px', on ? '#FFFFFF' : '#252538')
    g.textAlign = 'left'
  })
  rr(50, 1290, 680, 120, 60, '#252538')
  g.textAlign = 'center'
  text('Confirm booking', 390, 1365, '800 40px', '#FFFFFF')
  text('No app. No login. Just your name and number.', 390, 1480, '500 28px', '#6B6B80')
  g.textAlign = 'left'
}

/**
 * The hero's 3D phone: a business's booking page on a glossy handset, with rings, spheres and
 * a clock floating round it. Turns toward the pointer; still when the visitor asks for less motion.
 */
export default function Phone3D({ slide }: { slide: Slide }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const redraw = useRef<(s: Slide) => void>(() => {})

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    } catch {
      canvas.style.display = 'none' // no WebGL: the hero reads fine without the phone
      return
    }
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.outputColorSpace = THREE.SRGBColorSpace

    const scene = new THREE.Scene()
    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
    camera.position.set(0, 0, 19.5)

    const screenCanvas = document.createElement('canvas')
    screenCanvas.width = 780
    screenCanvas.height = 1640
    const g = screenCanvas.getContext('2d')!
    const texture = new THREE.CanvasTexture(screenCanvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy()

    const phone = new THREE.Group()
    phone.add(new THREE.Mesh(
      new RoundedBoxGeometry(4.1, 8.4, 0.42, 8, 0.55),
      new THREE.MeshPhysicalMaterial({ color: 0x2a2a44, metalness: 0.85, roughness: 0.25, clearcoat: 1 }),
    ))
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.75, 7.88), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }))
    screen.position.z = 0.215
    phone.add(screen)
    const notch = new THREE.Mesh(new RoundedBoxGeometry(1.1, 0.26, 0.05, 4, 0.12), new THREE.MeshBasicMaterial({ color: 0x111118 }))
    notch.position.set(0, 3.7, 0.23)
    phone.add(notch)
    phone.position.set(0.6, -0.2, 0)
    scene.add(phone)

    const glossy = (color: number) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.15, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.1 })
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.32, 48, 96), glossy(0x8e8cf0))
    ring.position.set(-2.6, 2.9, -1)
    const pink = new THREE.Mesh(new THREE.SphereGeometry(0.62, 64, 64), glossy(0xf3b6d6))
    pink.position.set(3.0, -3.0, 0.6)
    const violet = new THREE.Mesh(new THREE.SphereGeometry(0.34, 64, 64), glossy(0x5b5bd6))
    violet.position.set(-2.4, -3.4, 1.2)
    const clock = new THREE.Group()
    clock.add(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.28, 64), glossy(0xffffff)))
    const handMat = new THREE.MeshStandardMaterial({ color: 0x5b5bd6 })
    for (const [len, angle] of [[0.55, 0], [0.75, 2.1]]) {
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.09, len, 0.06), handMat)
      hand.position.set((Math.sin(angle) * len) / 2, 0.16, (-Math.cos(angle) * len) / 2)
      hand.rotation.set(Math.PI / 2, 0, -angle)
      clock.add(hand)
    }
    clock.rotation.set(1.25, 0, 0.35)
    clock.position.set(3.1, 2.6, 0.8)
    scene.add(ring, pink, violet, clock)

    scene.add(new THREE.AmbientLight(0xffffff, 0.4))
    const key = new THREE.DirectionalLight(0xffffff, 2.2)
    key.position.set(-4, 6, 8)
    const rim = new THREE.DirectionalLight(0xb9b8ff, 3)
    rim.position.set(6, 2, -4)
    scene.add(key, rim)

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = canvas
      if (!w || !h) return
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const pointer = { x: 0, y: 0 }
    const onPointer = (e: PointerEvent) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    if (!still) window.addEventListener('pointermove', onPointer)

    const base = { x: 0.12, y: -0.42, z: 0.08 }
    const render = () => renderer.render(scene, camera)
    let frame = 0
    let visible = true
    const tick = (t: number) => {
      frame = requestAnimationFrame(tick)
      if (!visible) return
      const s = t / 1000
      phone.rotation.x += (base.x + pointer.y * 0.12 - phone.rotation.x) * 0.06
      phone.rotation.y += (base.y + pointer.x * 0.28 - phone.rotation.y) * 0.06
      phone.rotation.z = base.z
      phone.position.y = -0.2 + Math.sin(s * 0.9) * 0.12
      ring.rotation.set(1.0 + s * 0.3, 0.4 + s * 0.2, 0)
      ring.position.y = 2.9 + Math.sin(s * 1.1 + 1) * 0.15
      pink.position.y = -3.0 + Math.sin(s * 0.8 + 2) * 0.18
      violet.position.y = -3.4 + Math.sin(s * 1.3) * 0.14
      clock.rotation.z = 0.35 + Math.sin(s * 0.6) * 0.15
      render()
    }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    io.observe(canvas)

    redraw.current = (s: Slide) => {
      drawScreen(g, s)
      texture.needsUpdate = true
      if (still) render()
    }
    phone.rotation.set(base.x, base.y, base.z)
    void document.fonts.ready.then(() => redraw.current(slide)) // phone text in the page font
    redraw.current(slide)
    if (still) render()
    else frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onPointer)
      ro.disconnect()
      io.disconnect()
      redraw.current = () => {}
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose()
          ;(o.material as THREE.Material).dispose()
        }
      })
      texture.dispose()
      pmrem.dispose()
      renderer.dispose()
    }
    // The scene is built once; slide changes only repaint the screen (effect below).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => redraw.current(slide), [slide])

  return <canvas ref={canvasRef} className="lp-phone" aria-hidden="true" />
}
