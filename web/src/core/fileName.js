// 2026-12-27_Clouds-Integrated-Solutions_Business-Card_v01
// The version counts the downloads of that name made in this browser, so a second one does not replace the first.
const words = (text) => (text ?? '').split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean).join('-')

// the date where the user is, not in UTC: just after midnight those differ in Cairo
const today = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')

// blocked storage means every file is v01, and the browser numbers the copies itself
const read = (key) => {
  try {
    return Number(localStorage.getItem(key)) || 0
  } catch {
    return 0
  }
}

export function pdfName(company, what = 'Business-Card', date = new Date()) {
  const base = [today(date), words(company), what].filter(Boolean).join('_')
  const version = read(`pdf:${base}`) + 1
  return {
    name: `${base}_v${String(version).padStart(2, '0')}.pdf`,
    // call once the file is saved
    used: () => {
      try {
        localStorage.setItem(`pdf:${base}`, version)
      } catch {
        // nothing to remember it with
      }
    },
  }
}
