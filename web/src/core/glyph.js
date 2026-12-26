// Which field an icon stands for (phone, envelope, globe, pin), from its picture alone.
// Used only when no text was read on the card.
const PATHS = {
	phone: 'M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z',
	email: 'M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z',
	address: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z',
}
const N = 24 // size of the grid two shapes are compared on
const MIN_SCORE = 0.45
const MIN_LEAD = 0.05 // over the second best, or the icon counts as unknown

// The mark in the middle of the icon, cropped square and scaled to N x N coverage values.
function mark(canvas) {
	const { width: W, height: H } = canvas
	const d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data
	const R = Math.min(W, H) * 0.36 // leaves out the badge's edge and the card around it
	const inside = (x, y) => Math.hypot(x - W / 2, y - H / 2) < R
	const lum = (x, y) => {
		const i = (y * W + x) * 4
		return d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114
	}
	const values = []
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inside(x, y)) values.push(lum(x, y))
	let lo = 255, hi = 0
	for (const v of values) {
		lo = Math.min(lo, v)
		hi = Math.max(hi, v)
	}
	const mid = (lo + hi) / 2
	// the mark is whichever tone covers less, so light-on-dark and dark-on-light both work
	const light = values.filter((v) => v > mid).length < values.length / 2
	const on = (x, y) => inside(x, y) && lum(x, y) > mid === light

	let x0 = W, y0 = H, x1 = 0, y1 = 0
	for (let y = 0; y < H; y++)
		for (let x = 0; x < W; x++)
			if (on(x, y)) {
				x0 = Math.min(x0, x)
				x1 = Math.max(x1, x)
				y0 = Math.min(y0, y)
				y1 = Math.max(y1, y)
			}
	const s = Math.max(x1 - x0 + 1, y1 - y0 + 1)
	const ox = (x0 + x1 + 1 - s) / 2, oy = (y0 + y1 + 1 - s) / 2
	const grid = []
	for (let j = 0; j < N; j++)
		for (let i = 0; i < N; i++) {
			let n = 0
			for (let b = 0; b < 3; b++)
				for (let a = 0; a < 3; a++) {
					const x = Math.floor(ox + ((i + (a + 0.5) / 3) * s) / N)
					const y = Math.floor(oy + ((j + (b + 0.5) / 3) * s) / N)
					if (x >= 0 && y >= 0 && x < W && y < H && on(x, y)) n++
				}
			grid.push(n / 9)
		}
	return grid
}

function square(size) {
	const c = document.createElement('canvas')
	c.width = c.height = size
	return c
}

function template(role) {
	const c = square(96)
	const g = c.getContext('2d', { willReadFrequently: true })
	g.fillStyle = '#000'
	g.fillRect(0, 0, 96, 96)
	g.translate(19.2, 19.2)
	g.scale(2.4, 2.4)
	g.fillStyle = g.strokeStyle = '#fff'
	if (role === 'web') {
		g.lineWidth = 1.5
		g.beginPath()
		g.arc(12, 12, 9.3, 0, Math.PI * 2)
		g.stroke()
		g.beginPath()
		g.ellipse(12, 12, 4, 9.3, 0, 0, Math.PI * 2)
		g.stroke()
		g.beginPath()
		g.moveTo(3, 9)
		g.lineTo(21, 9)
		g.moveTo(3, 15)
		g.lineTo(21, 15)
		g.stroke()
	} else g.fill(new Path2D(PATHS[role]), 'evenodd')
	return mark(c)
}

function score(a, b) {
	let both = 0, either = 0
	a.forEach((v, k) => {
		both += Math.min(v, b[k])
		either += Math.max(v, b[k])
	})
	return either ? both / either : 0
}

let templates

// 'phone', 'email', 'web', 'address', or 'erase' when the icon is not clearly one of them
export function iconRole(base, icon) {
	templates ??= ['phone', 'email', 'web', 'address'].map((role) => [role, template(role)])
	const w = Math.round(icon.x1 - icon.x0), h = Math.round(icon.y1 - icon.y0)
	const c = square(1)
	c.width = w
	c.height = h
	c.getContext('2d', { willReadFrequently: true }).drawImage(base, icon.x0, icon.y0, w, h, 0, 0, w, h)
	const seen = mark(c)
	const [best, next] = templates.map(([role, t]) => [role, score(seen, t)]).sort((a, b) => b[1] - a[1])
	return best[1] >= MIN_SCORE && best[1] - next[1] >= MIN_LEAD ? best[0] : 'erase'
}
