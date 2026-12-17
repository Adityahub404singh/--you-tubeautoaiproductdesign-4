"use client"

import { useEffect, useRef } from "react"

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  alpha: number
  pulseSpeed: number
  phase: number
}

interface EnergyWave {
  amplitude: number
  wavelength: number
  speed: number
  offset: number
  color: string
  yRatio: number
}

export function ProVfxEngine() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (prefersReduced) return

    let width = (canvas.width = window.innerWidth)
    let height = (canvas.height = window.innerHeight)

    const mouse = { x: width / 2, y: height / 2, active: false }
    const palette = ["#ff4d6d", "#8b5cf6", "#38bdf8", "#f43f5e", "#a855f7"]

    const particleCount = Math.min(90, Math.floor((width * height) / 16000))
    const particles: Particle[] = Array.from({ length: particleCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.65,
      vy: (Math.random() - 0.5) * 0.65,
      size: Math.random() * 2.4 + 0.9,
      color: palette[i % palette.length],
      alpha: Math.random() * 0.55 + 0.25,
      pulseSpeed: Math.random() * 0.03 + 0.01,
      phase: Math.random() * Math.PI * 2,
    }))

    const waves: EnergyWave[] = [
      { amplitude: 36, wavelength: 0.0045, speed: 0.018, offset: 0, color: "rgba(139,92,246,0.16)", yRatio: 0.32 },
      { amplitude: 48, wavelength: 0.0032, speed: -0.013, offset: 2.1, color: "rgba(255,77,109,0.14)", yRatio: 0.55 },
      { amplitude: 30, wavelength: 0.0055, speed: 0.022, offset: 4.4, color: "rgba(56,189,248,0.12)", yRatio: 0.78 },
    ]

    let time = 0
    let raf = 0

    const drawWaves = () => {
      for (const w of waves) {
        ctx.beginPath()
        const baseY = height * w.yRatio
        for (let x = 0; x <= width; x += 18) {
          const y = baseY + Math.sin(x * w.wavelength + time * w.speed + w.offset) * w.amplitude
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.strokeStyle = w.color
        ctx.lineWidth = 1.6
        ctx.stroke()
      }
    }

    const drawParticles = () => {
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]

        if (mouse.active) {
          const dx = mouse.x - p.x
          const dy = mouse.y - p.y
          const dist = Math.hypot(dx, dy)
          if (dist < 180 && dist > 1) {
            const force = (180 - dist) / 180
            p.vx += (dx / dist) * force * 0.035
            p.vy += (dy / dist) * force * 0.035
          }
        }

        p.vx *= 0.992
        p.vy *= 0.992
        p.x += p.vx
        p.y += p.vy

        if (p.x < 0) p.x = width
        if (p.x > width) p.x = 0
        if (p.y < 0) p.y = height
        if (p.y > height) p.y = 0

        const pulse = 0.7 + 0.3 * Math.sin(time * p.pulseSpeed * 10 + p.phase)
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size * pulse, 0, Math.PI * 2)
        ctx.fillStyle = p.color
        ctx.globalAlpha = p.alpha * pulse
        ctx.fill()
        ctx.globalAlpha = 1

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j]
          const dist = Math.hypot(p.x - q.x, p.y - q.y)
          if (dist < 135) {
            ctx.beginPath()
            ctx.moveTo(p.x, p.y)
            ctx.lineTo(q.x, q.y)
            ctx.strokeStyle = `rgba(139, 92, 246, ${(1 - dist / 135) * 0.16})`
            ctx.lineWidth = 0.8
            ctx.stroke()
          }
        }
      }
    }

    const render = () => {
      time += 1
      ctx.clearRect(0, 0, width, height)
      drawWaves()
      drawParticles()
      raf = requestAnimationFrame(render)
    }

    const onResize = () => {
      width = canvas.width = window.innerWidth
      height = canvas.height = window.innerHeight
    }

    const onMouseMove = (e: MouseEvent) => {
      mouse.x = e.clientX
      mouse.y = e.clientY
      mouse.active = true
    }

    const onMouseLeave = () => {
      mouse.active = false
    }

    window.addEventListener("resize", onResize)
    window.addEventListener("mousemove", onMouseMove)
    window.addEventListener("mouseleave", onMouseLeave)
    raf = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("resize", onResize)
      window.removeEventListener("mousemove", onMouseMove)
      window.removeEventListener("mouseleave", onMouseLeave)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-75"
    />
  )
}
