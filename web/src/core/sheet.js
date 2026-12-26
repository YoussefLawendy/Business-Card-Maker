import { FIELDS } from './card.js'
import { unzip } from './fonts.js'

const HEADERS = [
  ['company', /company|organi[sz]ation|الشرك/i], ['email', /e-?mail|البريد|ايميل|إيميل/i], ['first', /^first ?name$/i],
  ['last', /^(last|family) ?name$|surname/i], ['title', /title|position|job|role|الوظيف|المسمى/i],
  ['phone', /mobile|phone|\btel\b|whats|موبايل|هاتف|تليفون/i], ['address', /address|العنوان/i], ['web', /web|site|url|الموقع/i],
  ['name', /name|الاسم|اسم/i],
]
const MAX_ROWS = 100
export const SAMPLE =
  '\uFEFFName,Position,Company,Mobile,Email,Address,Website\nMona Adel,Product Designer,Acme Trading,+20 100 000 0000,mona@example.com,"10 Sample Street, Cairo",https://example.com\n'

// a sheet often stores a phone as a number, which loses its + or first 0
export function phoneFix(v) {
  let p = v.replace(/[^\d+]/g, '')
  if (p.startsWith('00')) p = '+' + p.slice(2)
  if (/^20\d{10}$/.test(p)) p = '+' + p
  if (/^0?1\d{9}$/.test(p)) p = '+20' + p.replace(/^0/, '')
  const m = p.match(/^(\+20)(\d{3})(\d{3})(\d{4})$/)
  return m ? m.slice(1).join(' ') : v.trim()
}

export function csvRows(text) {
  const t = text.replace(/^\uFEFF/, ''), first = t.split('\n')[0], count = (c) => first.split(c).length
  const sep = count(';') > count(',') ? ';' : ',', rows = [['']]
  let quoted = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i], row = rows.at(-1)
    if (quoted) {
      if (c === '"' && t[i + 1] === '"') {
        row[row.length - 1] += '"'
        i++
      } else if (c === '"') quoted = false
      else row[row.length - 1] += c
    } else if (c === '"') quoted = true
    else if (c === sep) row.push('')
    else if (c === '\n') rows.push([''])
    else if (c !== '\r') row[row.length - 1] += c
  }
  return rows
}

// An .xlsx file is a ZIP of XML written by a program, so tags are matched by name and never sit inside a tag of the same name.
const tags = (xml, name) =>
  [...xml.matchAll(new RegExp(`<(?:\\w+:)?${name}\\b((?:[^>"]|"[^"]*")*?)(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`, 'g'))].map(([, attrs, body = '']) => ({ attrs, body }))
const attr = (tag, name) => tag.attrs.match(new RegExp(`(?:^|[\\s:])${name}="([^"]*)"`))?.[1]
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const plain = (s) => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, h, d, n) => (n ? NAMED[n] ?? all : String.fromCodePoint(h ? parseInt(h, 16) : +d)))
// the text of a cell can be in several pieces; rPh holds pronunciation, not text
const pieces = (xml) => plain(tags(xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, ''), 't').map((t) => t.body).join(''))
const column = (ref) => [...ref.replace(/\d+/, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1

// the first sheet of a workbook, as rows of text
export async function xlsxRows(file) {
  const files = new Map((await unzip(file, /\.(xml|rels)$/i)).map((f) => [f.path, f]))
  const read = async (path) => (files.has(path) ? new TextDecoder().decode(await files.get(path).arrayBuffer()) : '')
  const id = attr(tags(await read('xl/workbook.xml'), 'sheet')[0], 'id')
  const target = attr(tags(await read('xl/_rels/workbook.xml.rels'), 'Relationship').find((r) => attr(r, 'Id') === id), 'Target')
  const shared = tags(await read('xl/sharedStrings.xml'), 'si').map((s) => pieces(s.body))
  return tags(await read(target.startsWith('/') ? target.slice(1) : 'xl/' + target), 'row').map((row) => {
    const cells = []
    for (const c of tags(row.body, 'c')) {
      const type = attr(c, 't'), ref = attr(c, 'r'), value = plain(tags(c.body, 'v')[0]?.body ?? '')
      cells[ref ? column(ref) : cells.length] =
        type === 's' ? shared[value] : type === 'inlineStr' ? pieces(c.body) : type || !value ? value : String(+value) // 2.01E+11 is a phone
    }
    return Array.from(cells, (v) => v ?? '')
  })
}

// Rows of text to people with our field names. Throws when no column or no person is found.
export function toPeople(rows) {
  const [head = [], ...body] = rows.filter((r) => r.some((v) => v.trim()))
  const keys = head.map((h) => HEADERS.find(([, re]) => re.test(h.trim()))?.[0])
  if (!keys.some(Boolean) || !body.length) throw new Error('no people in the sheet')
  const people = body.slice(0, MAX_ROWS).map((r) => {
    const o = {}
    keys.forEach((k, i) => {
      if (k && !o[k]) o[k] = (r[i] || '').trim()
    })
    if ('first' in o || 'last' in o) o.name = [o.first, o.last].filter(Boolean).join(' ')
    if (o.phone) o.phone = phoneFix(o.phone)
    return Object.fromEntries(FIELDS.filter((f) => f in o).map((f) => [f, o[f]]))
  })
  const skipped = head.filter((h, i) => !keys[i] && h.trim())
  const message = `${people.length} people. Used columns: ${head.filter((h, i) => keys[i]).join(', ')}.` +
    (skipped.length ? ` Not used: ${skipped.join(', ')}.` : '') + (body.length > MAX_ROWS ? ` Only the first ${MAX_ROWS} rows are used.` : '')
  return { people, message }
}

export const readSheet = async (file) => toPeople(/\.csv$/i.test(file.name) ? csvRows(await file.text()) : await xlsxRows(file))
