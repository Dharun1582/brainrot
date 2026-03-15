import { useRef, useEffect, useState } from 'react'
import Header from '../components/Header'
import Footer from '../components/Footer'

const MAX_UNDO = 30
const MIN_SIZE = 1
const MAX_SIZE = 100
/** Used only for JPG export (JPEG doesn't support transparency). */
const JPG_BG = '#ffffff'

const TOOLS = ['pen', 'brush', 'sketch', 'eraser']
const SHAPES = [
  { value: 'none', label: 'None' },
  { value: 'line', label: 'Line' },
  { value: 'circle', label: 'Circle' },
  { value: 'rectangle', label: 'Rectangle' },
  { value: 'triangle', label: 'Triangle' },
  { value: 'star', label: 'Star' },
  { value: 'diamond', label: 'Diamond' },
]

function sanitizeFilename(name) {
  if (!name || typeof name !== 'string') return 'canvas'
  const s = name.replace(/[/\\?*:"<>|]/g, '').trim()
  return s || 'canvas'
}

/** Normalize mouse or touch event to clientX/clientY (for canvas/overlay coordinate math). */
function getEventClientPos(e) {
  if (e.touches?.length) return { clientX: e.touches[0].clientX, clientY: e.touches[0].clientY }
  if (e.changedTouches?.length) return { clientX: e.changedTouches[0].clientX, clientY: e.changedTouches[0].clientY }
  return { clientX: e.clientX, clientY: e.clientY }
}

function getPoint(canvas, e) {
  const pos = getEventClientPos(e)
  const r = canvas.getBoundingClientRect()
  const scaleX = canvas.width / r.width
  const scaleY = canvas.height / r.height
  return { x: (pos.clientX - r.left) * scaleX, y: (pos.clientY - r.top) * scaleY }
}

function getShapeBounds(shape) {
  const { type, x1, y1, x2, y2 } = shape
  if (type === 'line') {
    return { minX: Math.min(x1, x2), minY: Math.min(y1, y2), maxX: Math.max(x1, x2), maxY: Math.max(y1, y2) }
  }
  return { minX: Math.min(x1, x2), minY: Math.min(y1, y2), maxX: Math.max(x1, x2), maxY: Math.max(y1, y2) }
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.sqrt(dx * dx + dy * dy) || 1e-6
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (len * len)))
  const nx = x1 + t * dx
  const ny = y1 + t * dy
  return Math.sqrt((px - nx) ** 2 + (py - ny) ** 2)
}

function pointInShape(px, py, shape, padding = 6) {
  const b = getShapeBounds(shape)
  const pad = padding
  const st = shape.shapeType || shape.type
  if (st === 'line') {
    return distToSegment(px, py, shape.x1, shape.y1, shape.x2, shape.y2) <= pad
  }
  return px >= b.minX - pad && px <= b.maxX + pad && py >= b.minY - pad && py <= b.maxY + pad
}

const HANDLE_SIZE = 10
function drawSelectionHandles(ctx, shape) {
  const b = getShapeBounds(shape)
  ctx.fillStyle = '#111'
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 2
  const corners = [
    [b.minX, b.minY], [b.maxX, b.minY], [b.maxX, b.maxY], [b.minX, b.maxY]
  ]
  corners.forEach(([hx, hy]) => {
    ctx.fillRect(hx - HANDLE_SIZE / 2, hy - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE)
    ctx.strokeRect(hx - HANDLE_SIZE / 2, hy - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE)
  })
}

function getHandleAtPoint(px, py, shape) {
  const b = getShapeBounds(shape)
  const corners = [
    [b.minX, b.minY], [b.maxX, b.minY], [b.maxX, b.maxY], [b.minX, b.maxY]
  ]
  for (let i = 0; i < corners.length; i++) {
    const [hx, hy] = corners[i]
    if (Math.abs(px - hx) <= HANDLE_SIZE && Math.abs(py - hy) <= HANDLE_SIZE) return i
  }
  return -1
}

function getShapeAtPoint(px, py, shapes) {
  for (let i = shapes.length - 1; i >= 0; i--) {
    if (pointInShape(px, py, shapes[i])) return shapes[i]
  }
  return null
}

const btn = (active = false) => ({
  fontFamily: '"Archivo Black", sans-serif',
  fontSize: '0.85rem',
  padding: '10px 18px',
  border: '3px solid #111',
  borderRadius: '999px',
  cursor: 'pointer',
  background: active ? '#111' : '#fff',
  color: active ? '#fff' : '#111',
  boxShadow: '4px 4px 0 #555',
  transition: 'transform 0.15s, box-shadow 0.15s',
})

export default function Canvas() {
  const containerRef = useRef(null)
  const canvasRef = useRef(null)
  const shapeOverlayRef = useRef(null)
  const canvasWrapRef = useRef(null)
  const fileInputRef = useRef(null)
  const importInputRef = useRef(null)
  const colorInputRef = useRef(null)
  const [color, setColor] = useState('#111111')
  const [opacity, setOpacity] = useState(100)
  const [size, setSize] = useState(8)
  const [tool, setTool] = useState('pen')
  const [shape, setShape] = useState('none')
  const shapeStartRef = useRef(null)
  const [ready, setReady] = useState(false)
  const [canvasSize, setCanvasSize] = useState({ w: 600, h: 400 })
  const [floatingImage, setFloatingImage] = useState(null)
  const drawingRef = useRef(false)
  const lastRef = useRef(null)
  const isEraserRef = useRef(false)
  const undoStackRef = useRef([])
  const redoStackRef = useRef([])
  const [undoCount, setUndoCount] = useState(0)
  const [redoCount, setRedoCount] = useState(0)
  const [showExportPopup, setShowExportPopup] = useState(false)
  const [exportType, setExportType] = useState('png')
  const [exportFilename, setExportFilename] = useState('canvas')
  /** Ordered list of layers: { type: 'raster'|'shape'|'image', ... }. Raster = full-canvas bitmap. */
  const [layers, setLayers] = useState([])
  const layersLoadedRef = useRef([]) // cached Image per layer (raster/image only)
  const workingRasterRef = useRef(null) // current freehand strokes (drawn on top of all layers)
  const workingHasContentRef = useRef(false)
  const eraserPulledRef = useRef(false) // true when we pulled top layer into working for erasing
  const [selectedShapeId, setSelectedShapeId] = useState(null)
  const shapeDragRef = useRef(null)
  const shapeResizeRef = useRef(null)
  const dragRef = useRef(null)
  const resizeRef = useRef(false)
  const overlayRef = useRef(null)
  const handleDownRef = useRef(null)
  const handleMoveRef = useRef(null)
  const handleUpRef = useRef(null)
  const onOverlayMouseDownRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const el = canvasWrapRef.current || containerRef.current
    if (!canvas || !el) return
    const run = () => {
      const w = Math.min(1000, Math.max(400, Math.floor(el.clientWidth) || 600))
      const h = Math.min(600, Math.max(300, Math.floor(el.clientHeight) || 400))
      if (w <= 0 || h <= 0) return
      canvas.width = w
      canvas.height = h
      if (!workingRasterRef.current) workingRasterRef.current = document.createElement('canvas')
      workingRasterRef.current.width = w
      workingRasterRef.current.height = h
      workingRasterRef.current.getContext('2d').clearRect(0, 0, w, h)
      workingHasContentRef.current = false
      const overlay = shapeOverlayRef.current
      if (overlay) {
        overlay.width = w
        overlay.height = h
      }
      setCanvasSize({ w, h })
      setLayers([])
      layersLoadedRef.current = []
      setSelectedShapeId(null)
      setReady(true)
    }
    const id = requestAnimationFrame(run)
    const t = setTimeout(run, 100)
    return () => { cancelAnimationFrame(id); clearTimeout(t) }
  }, [])

  useEffect(() => {
    const onPaste = (e) => {
      const items = e.clipboardData?.items
      if (!items) return
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          e.preventDefault()
          const blob = item.getAsFile()
          if (!blob) return
          const reader = new FileReader()
          reader.onload = () => {
            const canvas = canvasRef.current
            if (!canvas) return
            if (floatingImage) commitFloatingImage()
            const dataUrl = reader.result
            const img = new Image()
            img.onload = () => {
              const maxW = 300
              const maxH = 220
              let w = img.width
              let h = img.height
              if (w > maxW || h > maxH) {
                const r = Math.min(maxW / w, maxH / h)
                w = Math.round(w * r)
                h = Math.round(h * r)
              }
              const x = (canvas.width - w) / 2
              const y = (canvas.height - h) / 2
              setFloatingImage({ x, y, w, h, dataUrl })
            }
            img.src = dataUrl
          }
          reader.readAsDataURL(blob)
          return
        }
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [floatingImage])

  const shapes = layers.filter((l) => l.type === 'shape')

  function flushWorkingRaster() {
    const working = workingRasterRef.current
    if (!working || !workingHasContentRef.current) return
    const canvas = canvasRef.current
    if (!canvas || working.width !== canvas.width || working.height !== canvas.height) return
    const dataUrl = working.toDataURL('image/png')
    const idx = layers.length
    setLayers((prev) => [...prev, { type: 'raster', dataUrl }])
    const img = new Image()
    img.onload = () => {
      while (layersLoadedRef.current.length < idx) layersLoadedRef.current.push(null)
      layersLoadedRef.current[idx] = img
      doRedraw()
    }
    img.src = dataUrl
    working.getContext('2d').clearRect(0, 0, working.width, working.height)
    workingHasContentRef.current = false
  }

  function drawLayersToCtx(ctx, canvas) {
    if (!canvas) return
    layers.forEach((layer, i) => {
      if (layer.type === 'raster') {
        const img = layersLoadedRef.current[i]
        if (img) ctx.drawImage(img, 0, 0)
      } else if (layer.type === 'shape') {
        ctx.save()
        ctx.strokeStyle = layer.color
        ctx.lineWidth = layer.size
        ctx.globalAlpha = (layer.opacity ?? 100) / 100
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        drawShapePath(ctx, layer.shapeType, layer.x1, layer.y1, layer.x2, layer.y2)
        ctx.restore()
      } else if (layer.type === 'image') {
        const img = layersLoadedRef.current[i]
        if (img) ctx.drawImage(img, layer.x, layer.y, layer.w, layer.h)
      }
    })
  }

  function getCompositeImage() {
    const canvas = canvasRef.current
    const working = workingRasterRef.current
    if (!canvas) return null
    const c = document.createElement('canvas')
    c.width = canvas.width
    c.height = canvas.height
    const ctx = c.getContext('2d')
    ctx.clearRect(0, 0, c.width, c.height)
    drawLayersToCtx(ctx, canvas)
    if (working) ctx.drawImage(working, 0, 0)
    return c.toDataURL('image/png')
  }

  function doRedraw() {
    const canvas = canvasRef.current
    const working = workingRasterRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    drawLayersToCtx(ctx, canvas)
    if (working) ctx.drawImage(working, 0, 0)
    if (selectedShapeId) {
      const sel = shapes.find((sh) => sh.id === selectedShapeId)
      if (sel) drawSelectionHandles(ctx, sel)
    }
  }

  useEffect(() => {
    doRedraw()
  }, [layers, selectedShapeId])

  useEffect(() => {
    const ref = layersLoadedRef.current
    layers.forEach((layer, i) => {
      if (layer.type !== 'raster' && layer.type !== 'image') return
      if (ref[i]) return
      const img = new Image()
      img.onload = () => {
        while (ref.length < i) ref.push(null)
        ref[i] = img
        doRedraw()
      }
      img.src = layer.dataUrl
    })
    ref.length = layers.length
  }, [layers])

  function saveUndo() {
    const data = getCompositeImage()
    if (!data) return
    undoStackRef.current.push(data)
    if (undoStackRef.current.length > MAX_UNDO) undoStackRef.current.shift()
    redoStackRef.current = []
    setUndoCount(undoStackRef.current.length)
    setRedoCount(0)
  }

  function undo() {
    const canvas = canvasRef.current
    const working = workingRasterRef.current
    const stack = undoStackRef.current
    if (!canvas || stack.length === 0) return
    redoStackRef.current.push(getCompositeImage())
    setRedoCount(redoStackRef.current.length)
    const dataUrl = stack.pop()
    setUndoCount(stack.length)
    setLayers([{ type: 'raster', dataUrl }])
    layersLoadedRef.current = []
    const img = new Image()
    img.onload = () => {
      layersLoadedRef.current[0] = img
      if (working) {
        working.getContext('2d').clearRect(0, 0, working.width, working.height)
        workingHasContentRef.current = false
      }
      setSelectedShapeId(null)
      doRedraw()
    }
    img.src = dataUrl
  }

  function redo() {
    const canvas = canvasRef.current
    const working = workingRasterRef.current
    const stack = redoStackRef.current
    if (!canvas || stack.length === 0) return
    undoStackRef.current.push(getCompositeImage())
    setUndoCount(undoStackRef.current.length)
    const dataUrl = stack.pop()
    setRedoCount(stack.length)
    setLayers([{ type: 'raster', dataUrl }])
    layersLoadedRef.current = []
    const img = new Image()
    img.onload = () => {
      layersLoadedRef.current[0] = img
      if (working) {
        working.getContext('2d').clearRect(0, 0, working.width, working.height)
        workingHasContentRef.current = false
      }
      setSelectedShapeId(null)
      doRedraw()
    }
    img.src = dataUrl
  }

  const undoRef = useRef(undo)
  const redoRef = useRef(redo)
  undoRef.current = undo
  redoRef.current = redo
  useEffect(() => {
    const h = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault()
        if (e.shiftKey) redoRef.current()
        else undoRef.current()
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  function commitFloatingImage() {
    if (!floatingImage) return
    saveUndo()
    const { x, y, w, h, dataUrl } = floatingImage
    setFloatingImage(null)
    const working = workingRasterRef.current
    const canvas = canvasRef.current
    const toAdd = []
    if (working && workingHasContentRef.current && canvas && working.width === canvas.width && working.height === canvas.height) {
      toAdd.push({ type: 'raster', dataUrl: working.toDataURL('image/png') })
      working.getContext('2d').clearRect(0, 0, working.width, working.height)
      workingHasContentRef.current = false
    }
    toAdd.push({ type: 'image', x, y, w, h, dataUrl })
    setLayers((prev) => [...prev, ...toAdd])
  }

  function drawLine(ctx, from, to, strokeColor, lineWidth, opts = {}) {
    const { brush = false, sketch = false, opacity: op } = opts
    const alpha = op !== undefined ? op / 100 : (sketch ? 0.75 : 1)
    ctx.save()
    if (brush) {
      ctx.shadowBlur = lineWidth * 0.8
      ctx.shadowColor = strokeColor
    }
    if (alpha < 1) ctx.globalAlpha = alpha
    ctx.strokeStyle = strokeColor
    ctx.lineWidth = lineWidth
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(to.x, to.y)
    ctx.stroke()
    ctx.restore()
  }

  function drawEraserLine(ctx, from, to, size) {
    ctx.save()
    ctx.globalCompositeOperation = 'destination-out'
    drawLine(ctx, from, to, '#000', size)
    ctx.globalCompositeOperation = 'source-over'
    ctx.restore()
  }

  function applyEraserToLayer(layer, layerIndex, from, to, eraserSize, cw, ch) {
    const img = layersLoadedRef.current[layerIndex]
    if (layer.type === 'raster') {
      if (!img) return layer
      const temp = document.createElement('canvas')
      temp.width = cw
      temp.height = ch
      const tctx = temp.getContext('2d')
      tctx.drawImage(img, 0, 0)
      drawEraserLine(tctx, from, to, eraserSize)
      return { type: 'raster', dataUrl: temp.toDataURL('image/png') }
    }
    if (layer.type === 'image') {
      if (!img) return layer
      const temp = document.createElement('canvas')
      temp.width = layer.w
      temp.height = layer.h
      const tctx = temp.getContext('2d')
      tctx.drawImage(img, 0, 0)
      const f = { x: from.x - layer.x, y: from.y - layer.y }
      const t = { x: to.x - layer.x, y: to.y - layer.y }
      drawEraserLine(tctx, f, t, eraserSize)
      return { type: 'image', x: layer.x, y: layer.y, w: layer.w, h: layer.h, dataUrl: temp.toDataURL('image/png') }
    }
    if (layer.type === 'shape') {
      const temp = document.createElement('canvas')
      temp.width = cw
      temp.height = ch
      const tctx = temp.getContext('2d')
      tctx.strokeStyle = layer.color
      tctx.lineWidth = layer.size
      tctx.globalAlpha = (layer.opacity ?? 100) / 100
      tctx.lineCap = 'round'
      tctx.lineJoin = 'round'
      drawShapePath(tctx, layer.shapeType, layer.x1, layer.y1, layer.x2, layer.y2)
      tctx.globalAlpha = 1
      drawEraserLine(tctx, from, to, eraserSize)
      return { type: 'raster', dataUrl: temp.toDataURL('image/png') }
    }
    return layer
  }

  function drawShapePath(ctx, shapeType, x1, y1, x2, y2) {
    ctx.beginPath()
    if (shapeType === 'line') {
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
    } else if (shapeType === 'circle') {
      const cx = (x1 + x2) / 2
      const cy = (y1 + y2) / 2
      const r = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2) / 2
      ctx.arc(cx, cy, Math.max(1, r), 0, Math.PI * 2)
    } else if (shapeType === 'rectangle') {
      const x = Math.min(x1, x2)
      const y = Math.min(y1, y2)
      ctx.rect(x, y, Math.abs(x2 - x1), Math.abs(y2 - y1))
    } else if (shapeType === 'triangle') {
      const cx = (x1 + x2) / 2
      const top = Math.min(y1, y2)
      const bottom = Math.max(y1, y2)
      const w = Math.abs(x2 - x1) / 2
      ctx.moveTo(cx, top)
      ctx.lineTo(cx + w, bottom)
      ctx.lineTo(cx - w, bottom)
      ctx.closePath()
    } else if (shapeType === 'star') {
      const cx = (x1 + x2) / 2
      const cy = (y1 + y2) / 2
      const outer = Math.max(4, Math.min(Math.abs(x2 - x1), Math.abs(y2 - y1)) / 2)
      const inner = outer * 0.4
      const points = 5
      for (let i = 0; i < points * 2; i++) {
        const r = i % 2 === 0 ? outer : inner
        const a = (i * Math.PI) / points - Math.PI / 2
        const x = cx + r * Math.cos(a)
        const y = cy + r * Math.sin(a)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
    } else if (shapeType === 'diamond') {
      const cx = (x1 + x2) / 2
      const cy = (y1 + y2) / 2
      const w = Math.abs(x2 - x1) / 2
      const h = Math.abs(y2 - y1) / 2
      ctx.moveTo(cx, cy - h)
      ctx.lineTo(cx + w, cy)
      ctx.lineTo(cx, cy + h)
      ctx.lineTo(cx - w, cy)
      ctx.closePath()
    }
    ctx.stroke()
  }

  function handleDown(e) {
    if (floatingImage) commitFloatingImage()
    const canvas = canvasRef.current
    if (!canvas || !ready) return
    const p = getPoint(canvas, e)
    if (shape !== 'none') {
      const selected = selectedShapeId ? shapes.find((s) => s.id === selectedShapeId) : null
      if (selected) {
        const handleIdx = getHandleAtPoint(p.x, p.y, selected)
        if (handleIdx >= 0) {
          shapeResizeRef.current = {
            shapeId: selected.id,
            handleIndex: handleIdx,
            startX: p.x,
            startY: p.y,
            initialBounds: getShapeBounds(selected),
          }
          drawingRef.current = false
          return
        }
        if (pointInShape(p.x, p.y, selected)) {
          shapeDragRef.current = {
            shapeId: selected.id,
            startX: p.x,
            startY: p.y,
            x1: selected.x1,
            y1: selected.y1,
            x2: selected.x2,
            y2: selected.y2,
          }
          drawingRef.current = false
          return
        }
      }
      const hit = getShapeAtPoint(p.x, p.y, shapes)
      if (hit) {
        setSelectedShapeId(hit.id)
        shapeDragRef.current = {
          shapeId: hit.id,
          startX: p.x,
          startY: p.y,
          x1: hit.x1,
          y1: hit.y1,
          x2: hit.x2,
          y2: hit.y2,
        }
        drawingRef.current = false
        return
      }
      shapeStartRef.current = p
      drawingRef.current = true
      return
    }
    setSelectedShapeId(null)
    drawingRef.current = true
    lastRef.current = p
    isEraserRef.current = tool === 'eraser'
    saveUndo()
    const working = workingRasterRef.current
    const bctx = working?.getContext('2d')
    if (!bctx || !canvas) return
    if (tool === 'eraser') {
      if (!workingHasContentRef.current && layers.length > 0 && working.width === canvas.width && working.height === canvas.height) {
        bctx.clearRect(0, 0, working.width, working.height)
        drawLayersToCtx(bctx, canvas)
        setLayers([])
        layersLoadedRef.current = []
        workingHasContentRef.current = true
        eraserPulledRef.current = true
      }
      bctx.globalCompositeOperation = 'destination-out'
      drawLine(bctx, p, p, '#000', size)
      bctx.globalCompositeOperation = 'source-over'
    } else {
      const brush = tool === 'brush'
      const sketch = tool === 'sketch'
      drawLine(bctx, p, p, color, size, { brush, sketch, opacity })
    }
    workingHasContentRef.current = true
  }

  function handleMove(e) {
    const canvas = canvasRef.current
    const p = canvas ? getPoint(canvas, e) : null
    const resize = shapeResizeRef.current
    if (resize && p) {
      setLayers((prev) => {
        const idx = prev.findIndex((l) => l.type === 'shape' && l.id === resize.shapeId)
        if (idx < 0) return prev
        const s = prev[idx]
        const b = resize.initialBounds
        const dx = p.x - resize.startX
        const dy = p.y - resize.startY
        const corners = [
          [b.minX, b.minY], [b.maxX, b.minY], [b.maxX, b.maxY], [b.minX, b.maxY]
        ]
        const [cx, cy] = corners[resize.handleIndex]
        const newCx = cx + dx
        const newCy = cy + dy
        let x1 = s.x1, y1 = s.y1, x2 = s.x2, y2 = s.y2
        const near = (a, b, c, d) => Math.abs(a - c) < 1 && Math.abs(b - d) < 1
        if (resize.handleIndex === 0) {
          if (near(s.x1, s.y1, b.minX, b.minY)) {
            x1 = newCx
            y1 = newCy
          } else {
            x2 = newCx
            y2 = newCy
          }
        } else if (resize.handleIndex === 1) {
          if (near(s.x1, s.y1, b.maxX, b.minY)) {
            x1 = newCx
            y1 = newCy
          } else {
            x2 = newCx
            y2 = newCy
          }
        } else if (resize.handleIndex === 2) {
          if (near(s.x1, s.y1, b.maxX, b.maxY)) {
            x1 = newCx
            y1 = newCy
          } else {
            x2 = newCx
            y2 = newCy
          }
        } else {
          if (near(s.x1, s.y1, b.minX, b.maxY)) {
            x1 = newCx
            y1 = newCy
          } else {
            x2 = newCx
            y2 = newCy
          }
        }
        const next = [...prev]
        next[idx] = { ...s, x1, y1, x2, y2 }
        return next
      })
      return
    }
    const drag = shapeDragRef.current
    if (drag && p) {
      const dx = p.x - drag.startX
      const dy = p.y - drag.startY
      setLayers((prev) => {
        const idx = prev.findIndex((l) => l.type === 'shape' && l.id === drag.shapeId)
        if (idx < 0) return prev
        const s = prev[idx]
        const next = [...prev]
        next[idx] = {
          ...s,
          x1: drag.x1 + dx,
          y1: drag.y1 + dy,
          x2: drag.x2 + dx,
          y2: drag.y2 + dy,
        }
        return next
      })
      shapeDragRef.current = { ...drag, startX: p.x, startY: p.y, x1: drag.x1 + dx, y1: drag.y1 + dy, x2: drag.x2 + dx, y2: drag.y2 + dy }
      return
    }
    if (shapeStartRef.current && shape !== 'none') {
      if (!canvas || !shapeOverlayRef.current) return
      const pt = getPoint(canvas, e)
      const overlay = shapeOverlayRef.current
      const octx = overlay.getContext('2d')
      octx.clearRect(0, 0, overlay.width, overlay.height)
      octx.strokeStyle = color
      octx.lineWidth = size
      octx.globalAlpha = opacity / 100
      octx.lineCap = 'round'
      octx.lineJoin = 'round'
      drawShapePath(octx, shape, shapeStartRef.current.x, shapeStartRef.current.y, pt.x, pt.y)
      octx.globalAlpha = 1
      return
    }
    if (resizeRef.current && floatingImage) {
      const overlay = overlayRef.current
      if (!overlay) return
      const rect = overlay.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      const scaleX = canvasSize.w / rect.width
      const scaleY = canvasSize.h / rect.height
      const pos = getEventClientPos(e)
      const cx = (pos.clientX - rect.left) * scaleX
      const cy = (pos.clientY - rect.top) * scaleY
      const newW = Math.max(20, cx - floatingImage.x)
      const newH = Math.max(20, cy - floatingImage.y)
      if (!Number.isFinite(newW) || !Number.isFinite(newH)) return
      setFloatingImage((prev) => prev ? { ...prev, w: newW, h: newH } : null)
      return
    }
    const imgDrag = dragRef.current
    if (imgDrag && floatingImage) {
      const overlay = overlayRef.current
      if (!overlay) return
      const rect = overlay.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      const scaleX = canvasSize.w / rect.width
      const scaleY = canvasSize.h / rect.height
      const pos = getEventClientPos(e)
      const cx = (pos.clientX - rect.left) * scaleX
      const cy = (pos.clientY - rect.top) * scaleY
      const dx = cx - imgDrag.canvasX
      const dy = cy - imgDrag.canvasY
      const newX = imgDrag.initialX + dx
      const newY = imgDrag.initialY + dy
      if (!Number.isFinite(newX) || !Number.isFinite(newY)) return
      setFloatingImage((prev) => prev ? { ...prev, x: newX, y: newY } : null)
      return
    }
    if (!drawingRef.current) return
    if (!canvas) return
    const pt = getPoint(canvas, e)
    const working = workingRasterRef.current
    const bctx = working?.getContext('2d')
    if (!bctx) return
    if (tool === 'eraser') {
      bctx.globalCompositeOperation = 'destination-out'
      drawLine(bctx, lastRef.current, pt, '#000', size)
      bctx.globalCompositeOperation = 'source-over'
    } else {
      const brush = tool === 'brush'
      const sketch = tool === 'sketch'
      drawLine(bctx, lastRef.current, pt, color, size, { brush, sketch, opacity })
    }
    lastRef.current = pt
    workingHasContentRef.current = true
    doRedraw()
  }

  function clearShapePreview() {
    const overlay = shapeOverlayRef.current
    if (overlay) overlay.getContext('2d').clearRect(0, 0, overlay.width, overlay.height)
    shapeStartRef.current = null
  }

  function handleUp(e) {
    if (shapeStartRef.current && shape !== 'none') {
      const canvas = canvasRef.current
      const overlay = shapeOverlayRef.current
      if (canvas && overlay) {
        const p = getPoint(canvas, e)
        if (Number.isFinite(p.x) && Number.isFinite(p.y)) {
          saveUndo()
          const working = workingRasterRef.current
          const toAdd = []
          if (working && workingHasContentRef.current && working.width === canvas.width && working.height === canvas.height) {
            toAdd.push({ type: 'raster', dataUrl: working.toDataURL('image/png') })
            working.getContext('2d').clearRect(0, 0, working.width, working.height)
            workingHasContentRef.current = false
          }
          const newShape = {
            type: 'shape',
            id: Date.now(),
            shapeType: shape,
            x1: shapeStartRef.current.x,
            y1: shapeStartRef.current.y,
            x2: p.x,
            y2: p.y,
            color,
            size,
            opacity,
          }
          toAdd.push(newShape)
          setLayers((prev) => [...prev, ...toAdd])
          setSelectedShapeId(newShape.id)
        }
      }
      clearShapePreview()
    }
    shapeResizeRef.current = null
    shapeDragRef.current = null
    if (eraserPulledRef.current && workingHasContentRef.current) {
      const working = workingRasterRef.current
      const canvas = canvasRef.current
      if (working && canvas && working.width === canvas.width && working.height === canvas.height) {
        const dataUrl = working.toDataURL('image/png')
        const idx = layers.length
        setLayers((prev) => [...prev, { type: 'raster', dataUrl }])
        const img = new Image()
        img.onload = () => {
          while (layersLoadedRef.current.length < idx) layersLoadedRef.current.push(null)
          layersLoadedRef.current[idx] = img
          doRedraw()
        }
        img.src = dataUrl
        working.getContext('2d').clearRect(0, 0, working.width, working.height)
        workingHasContentRef.current = false
      }
      eraserPulledRef.current = false
    }
    drawingRef.current = false
    lastRef.current = null
    dragRef.current = null
    resizeRef.current = false
    if (shape === 'none') doRedraw()
  }

  function clearCanvas() {
    setFloatingImage(null)
    const canvas = canvasRef.current
    if (!canvas) return
    saveUndo()
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setLayers([])
    layersLoadedRef.current = []
    setSelectedShapeId(null)
    const working = workingRasterRef.current
    if (working) {
      working.getContext('2d').clearRect(0, 0, working.width, working.height)
      workingHasContentRef.current = false
    }
    setUndoCount(undoStackRef.current.length)
  }

  function addImage(e) {
    const file = e.target.files?.[0]
    if (!file || !file.type.startsWith('image/')) return
    const canvas = canvasRef.current
    if (!canvas) return
    if (floatingImage) commitFloatingImage()
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = reader.result
      const img = new Image()
      img.onload = () => {
        const maxW = 300
        const maxH = 220
        let w = img.width
        let h = img.height
        if (w > maxW || h > maxH) {
          const r = Math.min(maxW / w, maxH / h)
          w = Math.round(w * r)
          h = Math.round(h * r)
        }
        const x = (canvas.width - w) / 2
        const y = (canvas.height - h) / 2
        setFloatingImage({ x, y, w, h, dataUrl })
      }
      img.src = dataUrl
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  function onOverlayMouseDown(e) {
    if (e.target === e.currentTarget) commitFloatingImage()
  }

  function onFloatingImageMouseDown(e) {
    e.stopPropagation()
    if (!e.touches?.length && e.button !== 0) return
    const overlay = overlayRef.current
    if (!overlay || !floatingImage) return
    const rect = overlay.getBoundingClientRect()
    const scaleX = canvasSize.w / rect.width
    const scaleY = canvasSize.h / rect.height
    const pos = getEventClientPos(e)
    const canvasX = (pos.clientX - rect.left) * scaleX
    const canvasY = (pos.clientY - rect.top) * scaleY
    dragRef.current = { canvasX, canvasY, initialX: floatingImage.x, initialY: floatingImage.y }
  }

  function onResizeHandleMouseDown(e) {
    e.stopPropagation()
    if (!e.touches?.length && e.button !== 0) return
    if (!e.touches?.length) e.preventDefault()
    resizeRef.current = true
  }

  useEffect(() => {
    const onGlobalMouseUp = () => {
      resizeRef.current = false
      dragRef.current = null
    }
    const onGlobalTouchEnd = () => {
      resizeRef.current = false
      dragRef.current = null
    }
    window.addEventListener('mouseup', onGlobalMouseUp)
    window.addEventListener('touchend', onGlobalTouchEnd, { passive: true })
    window.addEventListener('touchcancel', onGlobalTouchEnd, { passive: true })
    return () => {
      window.removeEventListener('mouseup', onGlobalMouseUp)
      window.removeEventListener('touchend', onGlobalTouchEnd)
      window.removeEventListener('touchcancel', onGlobalTouchEnd)
    }
  }, [])

  handleDownRef.current = handleDown
  handleMoveRef.current = handleMove
  handleUpRef.current = handleUp
  onOverlayMouseDownRef.current = onOverlayMouseDown

  useEffect(() => {
    const canvas = canvasRef.current
    const overlay = overlayRef.current
    if (!canvas) return
    const opts = { passive: false }
    const onTouchStart = (e) => {
      e.preventDefault()
      handleDownRef.current?.(e)
    }
    const onTouchMove = (e) => {
      e.preventDefault()
      handleMoveRef.current?.(e)
    }
    const onTouchEnd = (e) => {
      e.preventDefault()
      handleUpRef.current?.(e)
    }
    const onTouchCancel = (e) => {
      e.preventDefault()
      handleUpRef.current?.(e)
    }
    canvas.addEventListener('touchstart', onTouchStart, opts)
    canvas.addEventListener('touchmove', onTouchMove, opts)
    canvas.addEventListener('touchend', onTouchEnd, opts)
    canvas.addEventListener('touchcancel', onTouchCancel, opts)
    if (overlay) {
      const onOverlayTouchStart = (e) => {
        e.preventDefault()
        onOverlayMouseDownRef.current?.(e)
      }
      overlay.addEventListener('touchstart', onOverlayTouchStart, opts)
      overlay.addEventListener('touchmove', onTouchMove, opts)
      overlay.addEventListener('touchend', onTouchEnd, opts)
      overlay.addEventListener('touchcancel', onTouchCancel, opts)
      return () => {
        canvas.removeEventListener('touchstart', onTouchStart)
        canvas.removeEventListener('touchmove', onTouchMove)
        canvas.removeEventListener('touchend', onTouchEnd)
        canvas.removeEventListener('touchcancel', onTouchCancel)
        overlay.removeEventListener('touchstart', onOverlayTouchStart)
        overlay.removeEventListener('touchmove', onTouchMove)
        overlay.removeEventListener('touchend', onTouchEnd)
        overlay.removeEventListener('touchcancel', onTouchCancel)
      }
    }
    return () => {
      canvas.removeEventListener('touchstart', onTouchStart)
      canvas.removeEventListener('touchmove', onTouchMove)
      canvas.removeEventListener('touchend', onTouchEnd)
      canvas.removeEventListener('touchcancel', onTouchCancel)
    }
  }, [ready])

  function getExportCanvas() {
    const canvas = canvasRef.current
    if (!canvas) return null
    const c = document.createElement('canvas')
    c.width = canvas.width
    c.height = canvas.height
    const ctx = c.getContext('2d')
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.drawImage(canvas, 0, 0)
    if (floatingImage) {
      const img = new Image()
      img.src = floatingImage.dataUrl
      ctx.drawImage(img, floatingImage.x, floatingImage.y, floatingImage.w, floatingImage.h)
    }
    return c
  }

  function doExport(type, filename) {
    const base = sanitizeFilename(filename.trim() || 'canvas')
    const ext = type === 'png' ? '.png' : type === 'jpg' ? '.jpg' : '.btc'
    const name = base.endsWith(ext) ? base : base + ext
    if (type === 'png') {
      const c = getExportCanvas()
      if (!c) return
      const a = document.createElement('a')
      a.download = name
      a.href = c.toDataURL('image/png')
      a.click()
    } else if (type === 'jpg') {
      const canvas = canvasRef.current
      if (!canvas) return
      const c = document.createElement('canvas')
      c.width = canvas.width
      c.height = canvas.height
      const ctx = c.getContext('2d')
      ctx.fillStyle = JPG_BG
      ctx.fillRect(0, 0, c.width, c.height)
      ctx.drawImage(canvas, 0, 0)
      if (floatingImage) {
        const img = new Image()
        img.src = floatingImage.dataUrl
        ctx.drawImage(img, floatingImage.x, floatingImage.y, floatingImage.w, floatingImage.h)
      }
      const a = document.createElement('a')
      a.download = name
      a.href = c.toDataURL('image/jpeg', 0.9)
      a.click()
    } else {
      const c = getExportCanvas()
      if (!c) return
      const data = { version: 1, width: c.width, height: c.height, image: c.toDataURL('image/png') }
      const a = document.createElement('a')
      a.download = name
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
      a.click()
      URL.revokeObjectURL(a.href)
    }
  }

  function openExportPopup() {
    setExportFilename('canvas')
    setExportType('png')
    setShowExportPopup(true)
  }

  function importBTC(e) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result)
        const canvas = canvasRef.current
        if (!canvas || !data.image) return
        setFloatingImage(null)
        undoStackRef.current = []
        redoStackRef.current = []
        setUndoCount(0)
        setRedoCount(0)
        setLayers([{ type: 'raster', dataUrl: data.image }])
        layersLoadedRef.current = []
        setSelectedShapeId(null)
        const img = new Image()
        img.onload = () => {
          const w = data.width || img.width
          const h = data.height || img.height
          canvas.width = w
          canvas.height = h
          if (!workingRasterRef.current) workingRasterRef.current = document.createElement('canvas')
          workingRasterRef.current.width = w
          workingRasterRef.current.height = h
          workingRasterRef.current.getContext('2d').clearRect(0, 0, w, h)
          workingHasContentRef.current = false
          setCanvasSize({ w, h })
          layersLoadedRef.current[0] = img
          if (shapeOverlayRef.current) {
            shapeOverlayRef.current.width = w
            shapeOverlayRef.current.height = h
          }
          doRedraw()
        }
        img.src = data.image
      } catch (_) {
        alert('Invalid .btc file')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo+Black&family=DM+Sans:wght@400;500&display=swap');
        .paint-page { background: #f5f0e8; min-height: 100vh; display: flex; flex-direction: column; }
        .paint-page .paint-dotted { background-image: radial-gradient(#ccc 1px, transparent 1px); background-size: 24px 24px; }
        .paint-layout { display: flex; flex-direction: column; gap: 24px; width: 100%; max-width: 1200px; margin: 0 auto; padding: 24px; box-sizing: border-box; flex: 1; }
        @media (min-width: 900px) {
          .paint-layout { flex-direction: row; align-items: flex-start; }
          .paint-sidebar { flex: 0 0 auto; width: 200px; }
          .paint-canvas-wrap { flex: 1; min-width: 0; }
        }
        .paint-card { background: #fff; border: 3px solid #111; border-radius: 16px; box-shadow: 6px 6px 0 #111; padding: 20px; box-sizing: border-box; }
        .paint-sidebar { display: flex; flex-direction: column; gap: 16px; }
        .paint-nav-wrap { width: 100%; max-width: 1200px; margin: 0 auto; margin-top: 28px; padding: 0 24px; padding-bottom: 4px; box-sizing: border-box; }
        .paint-nav { display: flex; align-items: center; justify-content: flex-end; gap: 12px; flex-wrap: wrap; }
        .paint-nav .paint-nav-btn { font-family: 'Archivo Black', sans-serif; font-size: 0.85rem; padding: 10px 20px; border: 3px solid #111; border-radius: 999px; cursor: pointer; box-shadow: 4px 4px 0 #555; transition: transform 0.15s, box-shadow 0.15s; }
        .paint-nav .paint-nav-btn:hover { transform: translate(2px, 2px); box-shadow: 2px 2px 0 #555; }
        .paint-nav .paint-nav-btn.export { background: #F5D547; color: #111; border-color: #111; }
        .paint-nav .paint-nav-btn.import { background: #111; color: #F5D547; border-color: #111; }
        .paint-sidebar .tool-group { display: flex; flex-direction: column; gap: 8px; }
        .paint-sidebar .tool-group-label { font-family: 'DM Sans', sans-serif; font-size: 0.75rem; color: #555; font-weight: 500; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 2px; }
        .paint-sidebar select { width: 100%; font-family: 'DM Sans', sans-serif; font-size: 0.9rem; padding: 10px 12px; border: 3px solid #111; border-radius: 10px; background: #fff; cursor: pointer; appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23111' d='M6 8L1 3h10z'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 12px center; padding-right: 36px; box-shadow: 2px 2px 0 #555; transition: box-shadow 0.15s; }
        .paint-sidebar select:hover { box-shadow: 3px 3px 0 #555; }
        .paint-sidebar select:focus { outline: none; box-shadow: 3px 3px 0 #111; }
        .paint-export-popup-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; z-index: 1000; padding: 20px; }
        .paint-export-popup { background: #fff; border: 3px solid #111; border-radius: 16px; box-shadow: 6px 6px 0 #111; padding: 24px; max-width: 360px; width: 100%; font-family: 'DM Sans', sans-serif; }
        .paint-export-popup h3 { font-family: 'Archivo Black', sans-serif; margin: 0 0 16px; font-size: 1.2rem; color: #111; }
        .paint-export-popup .tool-group { margin-bottom: 16px; }
        .paint-export-popup .tool-group:last-of-type { margin-bottom: 20px; }
        .paint-export-popup .tool-group-label { font-family: 'DM Sans', sans-serif; font-size: 0.75rem; color: #555; font-weight: 500; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 6px; display: block; }
        .paint-export-popup select { width: 100%; font-family: 'DM Sans', sans-serif; font-size: 0.95rem; padding: 10px 12px; border: 3px solid #111; border-radius: 10px; background: #fff; cursor: pointer; appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23111' d='M6 8L1 3h10z'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 12px center; padding-right: 36px; box-shadow: 2px 2px 0 #555; }
        .paint-export-popup-actions { display: flex; gap: 12px; justify-content: flex-end; }
        .paint-export-popup-actions button { font-family: 'Archivo Black', sans-serif; padding: 10px 20px; border: 3px solid #111; border-radius: 999px; cursor: pointer; background: #fff; box-shadow: 4px 4px 0 #555; transition: transform 0.15s, box-shadow 0.15s; }
        .paint-export-popup-actions button:hover { transform: translate(2px, 2px); box-shadow: 2px 2px 0 #555; }
        .paint-export-popup-actions button.primary { background: #111; color: #fff; }
        .paint-color-row { display: flex; align-items: center; gap: 10px; }
        .paint-color-circle { width: 36px; height: 36px; border-radius: 50%; border: 3px solid #111; cursor: pointer; flex-shrink: 0; box-shadow: 2px 2px 0 #555; }
        .paint-color-picker-btn { width: 36px; height: 36px; border: 3px solid #111; border-radius: 8px; cursor: pointer; background: #fff; display: flex; align-items: center; justify-content: center; font-size: 1.1rem; box-shadow: 2px 2px 0 #555; }
        .paint-size-slider { flex: 1; min-width: 0; accent-color: #111; }
        .paint-size-value { font-family: 'DM Sans', sans-serif; font-size: 0.85rem; color: #555; min-width: 24px; text-align: right; }
        .paint-shape-overlay { position: absolute; left: 0; top: 0; width: 100%; height: 100%; pointer-events: none; }
        .paint-opacity-slider { flex: 1; min-width: 0; accent-color: #111; }
        .paint-canvas-layer { position: relative; display: block; }
        .paint-canvas-wrap { border: 3px solid #111; border-radius: 12px; overflow: hidden; box-shadow: inset 0 0 0 1px #ddd; display: flex; justify-content: center; align-items: center; min-height: 320px; position: relative; background-color: #e0e0e0; background-image: linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%); background-size: 16px 16px; background-position: 0 0, 0 8px, 8px -8px, -8px 0px; }
        .paint-canvas-inner { position: relative; display: flex; justify-content: center; align-items: center; min-height: 320px; }
        .paint-canvas-wrap .paint-canvas-layer canvas { display: block; max-width: 100%; max-height: 70vh; cursor: crosshair; touch-action: none; }
.paint-overlay { position: absolute; left: 0; top: 0; right: 0; bottom: 0; pointer-events: none; touch-action: none; }
.paint-overlay.has-floating { pointer-events: auto; }
        .paint-floating-img-wrap { position: absolute; cursor: move; pointer-events: auto; border: 2px dashed #111; box-sizing: border-box; }
        .paint-floating-img-wrap img { display: block; width: 100%; height: 100%; pointer-events: none; }
        .paint-resize-handle { position: absolute; right: -4px; bottom: -4px; width: 16px; height: 16px; background: #111; cursor: nwse-resize; border-radius: 2px; }
        .paint-sidebar button { width: 100%; }
        .paint-sidebar button:disabled { opacity: 0.5; cursor: not-allowed; }
        .paint-undo-redo { display: flex; gap: 8px; }
        .paint-undo-redo button { flex: 1; padding: 10px; font-size: 1.2rem; }
      `}</style>
      <div className="paint-page paint-dotted">
        <Header title="Canvas" description="Draw what's on your mind." showBack />
        <div className="paint-nav-wrap">
          <nav className="paint-nav">
            <button type="button" className="paint-nav-btn export" onClick={openExportPopup}>Export</button>
            <button type="button" className="paint-nav-btn import" onClick={() => importInputRef.current?.click()}>Import .btc</button>
          </nav>
        </div>
        <div ref={containerRef} className="paint-layout">
          <div className="paint-card paint-sidebar">
            <div className="tool-group">
              <span className="tool-group-label">Tool</span>
              <select value={tool} onChange={(e) => { commitFloatingImage(); if (shapeStartRef.current) clearShapePreview(); setTool(e.target.value) }}>
                {TOOLS.map((t) => (
                  <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                ))}
              </select>
            </div>
            <div className="tool-group">
              <span className="tool-group-label">Shape</span>
              <select value={shape} onChange={(e) => { if (shapeStartRef.current) clearShapePreview(); setShape(e.target.value) }}>
                {SHAPES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
            <div className="tool-group">
              <span className="tool-group-label">Color</span>
              <div className="paint-color-row">
                <div
                  className="paint-color-circle"
                  style={{ background: color }}
                  onClick={() => colorInputRef.current?.click()}
                  title="Current color"
                />
                <button type="button" className="paint-color-picker-btn" onClick={() => colorInputRef.current?.click()} title="Pick color">🎨</button>
                <input
                  ref={colorInputRef}
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }}
                  aria-hidden="true"
                />
              </div>
            </div>
            <div className="tool-group">
              <span className="tool-group-label">Opacity (%)</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="range"
                  className="paint-opacity-slider"
                  min={0}
                  max={100}
                  value={opacity}
                  onChange={(e) => setOpacity(Number(e.target.value))}
                />
                <span className="paint-size-value">{opacity}</span>
              </div>
            </div>
            <div className="tool-group">
              <span className="tool-group-label">Size (1–100)</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="range"
                  className="paint-size-slider"
                  min={MIN_SIZE}
                  max={MAX_SIZE}
                  value={size}
                  onChange={(e) => setSize(Number(e.target.value))}
                />
                <span className="paint-size-value">{size}</span>
              </div>
            </div>
            <div className="tool-group">
              <button type="button" style={{ ...btn(), width: '100%' }} onClick={() => fileInputRef.current?.click()}>Add image</button>
            </div>
            <div className="tool-group">
              <div className="paint-undo-redo">
                <button type="button" style={btn()} onClick={undo} disabled={undoCount === 0} title="Undo (Ctrl+Z)">↩</button>
                <button type="button" style={btn()} onClick={redo} disabled={redoCount === 0} title="Redo (Ctrl+Shift+Z)">↪</button>
              </div>
            </div>
            <div className="tool-group">
              <button type="button" style={{ ...btn(), background: '#c0392b', color: '#fff', borderColor: '#c0392b' }} onClick={clearCanvas}>Clear</button>
            </div>
          </div>

          <div ref={canvasWrapRef} className="paint-card paint-canvas-wrap" style={{ flex: 1 }}>
            <div className="paint-canvas-inner">
              <div className="paint-canvas-layer" style={{ width: canvasSize.w, height: canvasSize.h, maxWidth: '100%', maxHeight: '70vh' }}>
                <canvas
                  ref={canvasRef}
                  style={{ width: canvasSize.w, height: canvasSize.h, maxWidth: '100%', maxHeight: '70vh' }}
                  onMouseDown={handleDown}
                  onMouseMove={handleMove}
                  onMouseUp={handleUp}
                  onMouseLeave={handleUp}
                  onContextMenu={(e) => e.preventDefault()}
                />
                <canvas
                  ref={shapeOverlayRef}
                  className="paint-shape-overlay"
                  style={{ width: canvasSize.w, height: canvasSize.h, maxWidth: '100%', maxHeight: '70vh' }}
                />
                <div
                ref={overlayRef}
                className={`paint-overlay ${floatingImage ? 'has-floating' : ''}`}
                style={{ left: 0, top: 0, width: '100%', height: '100%' }}
                onMouseDown={onOverlayMouseDown}
                onMouseMove={handleMove}
                onMouseUp={handleUp}
                onMouseLeave={handleUp}
              >
                {floatingImage && (() => {
                  const x = Number.isFinite(floatingImage.x) ? floatingImage.x : 0
                  const y = Number.isFinite(floatingImage.y) ? floatingImage.y : 0
                  const w = Number.isFinite(floatingImage.w) && floatingImage.w > 0 ? floatingImage.w : 100
                  const h = Number.isFinite(floatingImage.h) && floatingImage.h > 0 ? floatingImage.h : 100
                  return (
                  <div
                    className="paint-floating-img-wrap"
                    style={{ left: x, top: y, width: w, height: h }}
                    onMouseDown={onFloatingImageMouseDown}
                    onTouchStart={onFloatingImageMouseDown}
                  >
                    <img src={floatingImage.dataUrl} alt="" draggable={false} />
                    <div
                      className="paint-resize-handle"
                      onMouseDown={onResizeHandleMouseDown}
                      onTouchStart={onResizeHandleMouseDown}
                    />
                  </div>
                  )
                })()}
                </div>
              </div>
            </div>
          </div>
        </div>
        <Footer />
      </div>
      <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={addImage} />
      <input ref={importInputRef} type="file" accept=".btc,application/json" style={{ display: 'none' }} onChange={importBTC} />

      {showExportPopup && (
        <div className="paint-export-popup-backdrop" onClick={() => setShowExportPopup(false)}>
          <div className="paint-export-popup" onClick={(e) => e.stopPropagation()}>
            <h3>Export</h3>
            <div className="tool-group">
              <span className="tool-group-label">Format</span>
              <select value={exportType} onChange={(e) => setExportType(e.target.value)}>
                <option value="png">PNG</option>
                <option value="jpg">JPG</option>
                <option value="btc">.btc</option>
              </select>
            </div>
            <div className="tool-group">
              <span className="tool-group-label">File name</span>
              <input
                type="text"
                value={exportFilename}
                onChange={(e) => setExportFilename(e.target.value)}
                placeholder="canvas"
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  border: '3px solid #111',
                  borderRadius: '8px',
                  fontFamily: "'DM Sans', sans-serif",
                  fontSize: '0.95rem',
                  boxSizing: 'border-box',
                }}
              />
              <span className="tool-group-label" style={{ marginTop: 4, fontSize: '0.75rem', color: '#888' }}>
                {exportFilename.trim() || 'canvas'}{exportType === 'png' ? '.png' : exportType === 'jpg' ? '.jpg' : '.btc'}
              </span>
            </div>
            <div className="paint-export-popup-actions">
              <button type="button" onClick={() => setShowExportPopup(false)}>Cancel</button>
              <button type="button" className="primary" onClick={() => { doExport(exportType, exportFilename); setShowExportPopup(false) }}>Export</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}