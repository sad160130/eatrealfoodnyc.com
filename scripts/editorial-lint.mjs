#!/usr/bin/env node
// Editorial linter, rules EL001 to EL019.
// Dependency-free, Node 20+. The same script runs on static HTML sites and on
// Next.js .tsx/.ts/.mdx sources. Everything site-specific lives in
// editorial-lint.config.json next to package.json.
//
// Usage:
//   node scripts/editorial-lint.mjs [paths or globs...] [--json] [--fix] [--changed] [--net]
//   node scripts/editorial-lint.mjs --url https://example.com/page
//   node scripts/editorial-lint.mjs --self-test
//
// Exit code 1 when any finding has severity "error".

import fs from "node:fs"
import path from "node:path"
import os from "node:os"
import { execFileSync } from "node:child_process"
import { fileURLToPath } from "node:url"

const SCRIPT_PATH = fileURLToPath(import.meta.url)
const SCRIPT_DIR = path.dirname(SCRIPT_PATH)

// ---------------------------------------------------------------------------
// Rule table
// ---------------------------------------------------------------------------

const RULES = {
  EL001: { severity: "error", title: "No em dashes, spaced en dashes or double hyphens in prose" },
  EL002: { severity: "error", title: "Primary sources: outbound links and sourced numbers" },
  EL003: { severity: "error", title: "First-hand evidence figure" },
  EL004: { severity: "error", title: "Byline linked to an author or team page" },
  EL005: { severity: "error", title: "dateModified is visible and not bumped without a real change" },
  EL006: { severity: "error", title: "One H1, title length and no clickbait" },
  EL007: { severity: "warn", title: "Answer first" },
  EL008: { severity: "warn", title: "Each part of a multi-part query has its own heading" },
  EL009: { severity: "error", title: "Near-duplicate page" },
  EL010: { severity: "warn", title: "Filler phrases" },
  EL011: { severity: "error", title: "No traffic, ranking or AI-citation promises" },
  EL012: { severity: "error", title: "Health claims need a source" },
  EL013: { severity: "warn", title: "Readability" },
  EL014: { severity: "error", title: "Images: alt, size, lazy loading, screenshot weight" },
  EL015: { severity: "error", title: "Valid JSON-LD" },
  EL016: { severity: "warn", title: "Time-bound data shows an as-of date" },
  EL017: { severity: "error", title: "Links resolve" },
  EL018: { severity: "error", title: "One URL per target query" },
  EL019: { severity: "warn", title: "Pillar and supporting pages link both ways" },
}

const DEFAULTS = {
  baseBranch: "origin/main",
  contentGlobs: ["**/*.html"],
  pageGlobs: ["**/*.html", "src/app/**/page.tsx", "app/**/page.tsx"],
  articleRequiredGlobs: null,
  evidenceRequiredGlobs: null,
  bylineRequiredGlobs: null,
  appDir: null,
  publicDir: null,
  htmlRoot: ".",
  bylineSelector: "a[rel=author]",
  authorPages: [],
  primaryDomains: [],
  minPrimaryLinks: 2,
  countNouns: [
    "restaurants", "restaurant", "listings", "listing", "inspections", "inspection", "violations",
    "violation", "neighborhoods", "boroughs", "reviews", "records", "kitchens", "places", "locations",
    "monitors", "screens", "models", "users", "people", "visitors", "tests", "products", "studies",
  ],
  thresholdPhrases: ["at least", "fewer than", "minimum of", "minimum", "no fewer than", "up to"],
  fillerPhrases: [
    "delve", "in today's fast-paced", "it's important to note", "unlock", "elevate", "game-changer",
    "navigating the world of",
  ],
  clickbaitWords: ["shocking", "unbelievable", "you won't believe", "secret", "hack"],
  promiseScopes: [],
  promisePatterns: [
    "\\b(?:guarantee[sd]?|boost|increase|grow|drive|double|triple|more)\\s+(?:your\\s+)?(?:web\\s+|site\\s+|organic\\s+|search\\s+)?(?:traffic|rankings?|visits|visitors|visibility)\\b",
    "\\brank(?:s|ing)?\\s+(?:higher|#?1|first|on (?:the )?first page|at the top)\\b",
    "\\btop of google\\b",
    "\\bpage one of google\\b",
    "\\bai citations?\\b",
    "\\bcited by (?:chatgpt|ai|perplexity|gemini|google ai|llms?)\\b",
    "\\b(?:chatgpt|perplexity|gemini|ai overviews?) will (?:cite|recommend|mention)\\b",
  ],
  healthClaimPatterns: [
    "\\bdetox(?:es|ing|ify)?\\b",
    "\\bcures?\\b",
    "\\bburns? (?:belly )?fat\\b",
    "\\bfat[- ]burning\\b",
    "\\bboosts? (?:your )?immun(?:ity|e system)\\b",
    "\\bclean\\b(?=[^.]{0,40}\\b(?:heals?|toxins?|disease|inflammation|immun\\w*|weight loss|lose weight|cleanse)\\b)",
    "\\b(?:heals?|toxins?|cleanse)\\b(?=[^.]{0,40}\\bclean\\b)",
  ],
  timeBoundPatterns: [
    "\\bcurrently\\b", "\\bright now\\b", "\\bthis year\\b", "\\blatest\\b", "\\bas it stands\\b",
    "\\btoday's\\b", "\\bmost recent\\b",
  ],
  asOfPatterns: ["\\bas of\\b", "\\bdata as of\\b", "\\bupdated\\b", "\\bcaptured\\b"],
  asOfCalls: [],
  readability: { maxGrade: 9, maxSentenceWords: 30, maxPassiveShare: 0.1, minWords: 120 },
  duplicateThreshold: 0.55,
  shingleSize: 5,
  screenshotPathPrefixes: ["/evidence/", "/screenshots/"],
  screenshotMaxBytes: 204800,
  linkTags: ["a", "Link"],
  imageTags: ["img", "Image"],
  nonProseAttrs: [
    "className", "class", "href", "src", "id", "key", "type", "rel", "target", "style", "variant", "as",
    "role", "sizes", "loading", "srcSet", "srcset", "width", "height", "dateTime", "datetime", "lang",
    "method", "action", "name", "value", "htmlFor", "for", "tone", "icon", "slug", "color", "size",
    "align", "placement", "position", "kind", "mode", "layout", "theme", "data-testid", "xmlns",
    "viewBox", "fill", "stroke", "d", "property", "charset", "media", "content-type", "http-equiv",
    "decoding", "fetchPriority", "fetchpriority", "crossOrigin", "integrity", "frameBorder", "allow",
    "inputMode", "autoComplete", "pattern", "aria-hidden", "aria-controls", "aria-describedby",
    "tabIndex", "dangerouslySetInnerHTML", "primaryHref", "secondaryHref", "anchorId", "answerHeadingId",
  ],
  nonProseKeys: [
    "className", "href", "src", "id", "key", "type", "slug", "url", "path", "icon", "emoji", "color",
    "variant", "@type", "@id", "@context", "pagePath", "videoId", "contentUrl", "embedUrl",
    "thumbnailUrl", "uploadDate", "datePublished", "dateModified", "publishedDate", "updatedDate",
    "category", "readTime", "tag", "borough", "pattern", "query", "anchor", "image", "logo",
  ],
  nonProseCalls: [
    "cn", "clsx", "cx", "twMerge", "classNames", "require", "fetch", "getGuideBySlug", "getCanonicalUrl",
    "Error", "querySelector", "querySelectorAll", "getElementById", "RegExp", "split", "join", "replace",
    "startsWith", "endsWith", "includes", "toLocaleString", "toLocaleDateString", "padStart", "Date",
    "URL", "redirect", "notFound", "log", "warn", "error", "groupBy", "findMany", "findFirst", "count",
    "test", "match", "localeCompare", "slice", "indexOf",
  ],
  constants: {},
  componentFacts: {},
  callFacts: {},
  guidesConfig: null,
  guidePagePattern: null,
  contentPlan: null,
  pages: {},
  clusters: [],
  knownRoutes: [],
  ignoreLinkPrefixes: ["/api/", "/_next/"],
  siteUrl: null,
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function toPosix(p) {
  return p.split(path.sep).join("/")
}

function globToRegex(glob) {
  let re = ""
  let i = 0
  while (i < glob.length) {
    const c = glob[i]
    if (c === "*") {
      if (glob[i + 1] === "*") {
        if (glob[i + 2] === "/") {
          re += "(?:.*/)?"
          i += 3
        } else {
          re += ".*"
          i += 2
        }
      } else {
        re += "[^/]*"
        i += 1
      }
    } else if (c === "?") {
      re += "[^/]"
      i += 1
    } else if (c === "{") {
      const end = glob.indexOf("}", i)
      const parts = glob.slice(i + 1, end).split(",").map((p) => p.replace(/[.+^$()|[\]\\]/g, "\\$&"))
      re += `(?:${parts.join("|")})`
      i = end + 1
    } else {
      re += c.replace(/[.+^$()|[\]\\]/g, "\\$&")
      i += 1
    }
  }
  return new RegExp(`^${re}$`)
}

function matchesAny(rel, globs) {
  if (!globs) return false
  return globs.some((g) => globToRegex(g).test(rel))
}

function walk(dir, root, out = []) {
  let entries
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const e of entries) {
    if (e.name === "node_modules" || e.name === ".git" || e.name === ".next" || e.name === "__fixtures__") continue
    const full = path.join(dir, e.name)
    if (e.isDirectory()) walk(full, root, out)
    else out.push(toPosix(path.relative(root, full)))
  }
  return out
}

function lineStarts(src) {
  const starts = [0]
  for (let i = 0; i < src.length; i++) if (src.charCodeAt(i) === 10) starts.push(i + 1)
  return starts
}

function lineAt(starts, offset) {
  let lo = 0
  let hi = starts.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (starts[mid] <= offset) lo = mid
    else hi = mid - 1
  }
  return lo + 1
}

const NAMED_ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "\u2014", ndash: "\u2013",
  hellip: "\u2026", rsquo: "\u2019", lsquo: "\u2018", rdquo: "\u201d", ldquo: "\u201c", middot: "\u00b7",
  copy: "\u00a9", reg: "\u00ae", trade: "\u2122", rarr: "\u2192", larr: "\u2190", times: "\u00d7",
  deg: "\u00b0", eacute: "\u00e9", bull: "\u2022",
}

function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, body) => {
    if (body[0] === "#") {
      const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : m
    }
    const v = NAMED_ENTITIES[body.toLowerCase()]
    return v === undefined ? m : v
  })
}

function words(s) {
  return (s.toLowerCase().match(/[a-z0-9']+/g) || []).filter((w) => w !== "'")
}

function splitSentences(text) {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"\u201c(])/)
    .map((s) => s.trim())
    .filter((s) => /[a-z]/i.test(s))
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

function isoToLong(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "")
  if (!m) return null
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`
}

// ---------------------------------------------------------------------------
// Document model
// ---------------------------------------------------------------------------

class DocBuilder {
  constructor(src, kind) {
    this.src = src
    this.kind = kind
    this.starts = lineStarts(src)
    this.elements = []
    this.texts = []
    this.jsonLd = []
    this.codeLinks = []
    this.stack = []
  }
  line(offset) {
    return lineAt(this.starts, offset)
  }
  open(tag, offset) {
    const el = {
      i: this.elements.length,
      tag,
      attrs: {},
      offset,
      end: offset,
      line: this.line(offset),
      parent: this.stack.length ? this.stack[this.stack.length - 1] : -1,
    }
    el.ancestors = [...this.stack]
    this.elements.push(el)
    this.stack.push(el.i)
    return el
  }
  close(tag, offset) {
    for (let k = this.stack.length - 1; k >= 0; k--) {
      const el = this.elements[this.stack[k]]
      if (tag === undefined || el.tag === tag || el.tag.toLowerCase() === String(tag).toLowerCase()) {
        el.end = offset
        this.stack.length = k
        return
      }
    }
  }
  current() {
    return this.stack.length ? this.stack[this.stack.length - 1] : -1
  }
  addText(text, offset, rawStart, rawEnd, info = {}) {
    if (!text || !text.trim()) return
    this.texts.push({
      text,
      offset,
      line: this.line(offset),
      rawStart,
      rawEnd,
      el: info.el !== undefined ? info.el : this.current(),
      ancestors: [...this.stack],
      kind: info.kind || "text",
      attr: info.attr || null,
      key: info.key || null,
      call: info.call || null,
      hasPlaceholders: Boolean(info.hasPlaceholders),
    })
  }
}

// ---------------------------------------------------------------------------
// HTML parser
// ---------------------------------------------------------------------------

const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"])

function parseAttrs(s, baseOffset) {
  const attrs = {}
  const re = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g
  let m
  while ((m = re.exec(s))) {
    const raw = m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4]
    attrs[m[1]] = { value: raw === undefined ? "" : decodeEntities(raw), expr: null, offset: baseOffset + m.index }
  }
  return attrs
}

function parseHtml(src) {
  const b = new DocBuilder(src, "html")
  let i = 0
  const n = src.length
  while (i < n) {
    const lt = src.indexOf("<", i)
    const textEnd = lt === -1 ? n : lt
    if (textEnd > i) {
      const raw = src.slice(i, textEnd)
      const text = decodeEntities(raw).replace(/\s+/g, " ")
      if (text.trim()) b.addText(text, i, i, textEnd)
    }
    if (lt === -1) break
    if (src.startsWith("<!--", lt)) {
      const end = src.indexOf("-->", lt + 4)
      i = end === -1 ? n : end + 3
      continue
    }
    if (src[lt + 1] === "!" || src[lt + 1] === "?") {
      const end = src.indexOf(">", lt)
      i = end === -1 ? n : end + 1
      continue
    }
    if (src[lt + 1] === "/") {
      const end = src.indexOf(">", lt)
      const tag = src.slice(lt + 2, end).trim().toLowerCase()
      b.close(tag, lt)
      i = end === -1 ? n : end + 1
      continue
    }
    const m = /^<([a-zA-Z][\w:-]*)/.exec(src.slice(lt, lt + 64))
    if (!m) {
      b.addText("<", lt, lt, lt + 1)
      i = lt + 1
      continue
    }
    // find tag end respecting quotes
    let j = lt + m[0].length
    let q = null
    while (j < n) {
      const c = src[j]
      if (q) {
        if (c === q) q = null
      } else if (c === '"' || c === "'") q = c
      else if (c === ">") break
      j++
    }
    const tag = m[1].toLowerCase()
    const attrSrc = src.slice(lt + m[0].length, j)
    const el = b.open(tag, lt)
    el.attrs = parseAttrs(attrSrc.replace(/\/\s*$/, ""), lt + m[0].length)
    const selfClose = /\/\s*$/.test(attrSrc)
    i = j + 1
    if (tag === "script" || tag === "style") {
      const endTag = src.toLowerCase().indexOf(`</${tag}`, i)
      const end = endTag === -1 ? n : endTag
      const body = src.slice(i, end)
      if (tag === "script" && (el.attrs.type?.value || "").toLowerCase() === "application/ld+json") {
        b.jsonLd.push({ raw: body, offset: i, line: b.line(i) })
      }
      b.close(tag, end)
      const gt = src.indexOf(">", end)
      i = gt === -1 ? n : gt + 1
      continue
    }
    if (selfClose || VOID_TAGS.has(tag)) b.close(tag, j)
  }
  return b
}

// ---------------------------------------------------------------------------
// TSX / TS parser (JSX-aware lexer, no dependencies)
// ---------------------------------------------------------------------------

const REGEX_PREFIX = new Set(["(", ",", "=", ":", "[", "!", "&", "|", "?", "{", "}", ";", "+", "-", "*", "%", "<", ">", "~", "^", "=>", "", "return", "typeof", "case", "do", "else", "in", "of", "new", "delete", "void", "throw", "yield", "await", "&&", "||", "??"])
const JSX_PREFIX = new Set(["(", ",", "=", ":", "[", "!", "&", "|", "?", "{", "}", ";", "=>", "", "return", "case", "default", "else", "&&", "||", "??", "yield", "await"])

class TsxParser {
  constructor(src) {
    this.src = src
    this.i = 0
    this.b = new DocBuilder(src, "tsx")
    this.prev = ""
    this.pendingKey = null
    this.attrCtx = null
    this.callStack = []
    this.lastIdent = null
  }
  parse() {
    this.parseCode(null)
    return this.b
  }
  peekNonSpace(from) {
    let j = from
    const s = this.src
    while (j < s.length && /\s/.test(s[j])) j++
    return s[j]
  }
  skipSpaceAndComments() {
    const s = this.src
    for (;;) {
      while (this.i < s.length && /\s/.test(s[this.i])) this.i++
      if (s.startsWith("//", this.i)) {
        const e = s.indexOf("\n", this.i)
        this.i = e === -1 ? s.length : e + 1
      } else if (s.startsWith("/*", this.i)) {
        const e = s.indexOf("*/", this.i + 2)
        this.i = e === -1 ? s.length : e + 2
      } else return
    }
  }
  readString(q) {
    const s = this.src
    const start = this.i
    this.i++
    let out = ""
    while (this.i < s.length && s[this.i] !== q) {
      const c = s[this.i]
      if (c === "\\") {
        const d = s[this.i + 1]
        if (d === "n") out += "\n"
        else if (d === "t") out += "\t"
        else if (d === "r") out += ""
        else if (d === "u") {
          if (s[this.i + 2] === "{") {
            const e = s.indexOf("}", this.i)
            out += String.fromCodePoint(parseInt(s.slice(this.i + 3, e), 16))
            this.i = e - 1
          } else {
            out += String.fromCharCode(parseInt(s.slice(this.i + 2, this.i + 6), 16))
            this.i += 4
          }
        } else if (d === "x") {
          out += String.fromCharCode(parseInt(s.slice(this.i + 2, this.i + 4), 16))
          this.i += 2
        } else if (d === "\n") out += ""
        else out += d
        this.i += 2
        continue
      }
      if (c === "\n") break
      out += c
      this.i++
    }
    this.i++
    return { value: out, start, end: this.i }
  }
  emitCodeString(value, start, end, hasPlaceholders) {
    const key = this.pendingKey
    const call = this.callStack.length ? this.callStack[this.callStack.length - 1] : null
    // a string followed by ":" is an object key, not a value
    const next = this.peekNonSpace(this.i)
    if (next === ":" && this.src[this.skipIdx(this.i)] === ":" && !this.inTernaryColon()) {
      this.pendingKey = value
      return
    }
    this.b.addText(value, start, start, end, {
      kind: this.attrCtx ? "attrexpr" : "code",
      attr: this.attrCtx ? this.attrCtx.name : null,
      el: this.attrCtx ? this.attrCtx.el : undefined,
      key,
      call,
      hasPlaceholders,
    })
  }
  skipIdx(from) {
    let j = from
    while (j < this.src.length && /\s/.test(this.src[j])) j++
    return j
  }
  inTernaryColon() {
    return this.prev === "?"
  }
  readTemplate() {
    const s = this.src
    const start = this.i
    this.i++
    let out = ""
    let placeholders = false
    while (this.i < s.length && s[this.i] !== "`") {
      const c = s[this.i]
      if (c === "\\") {
        const d = s[this.i + 1]
        out += d === "n" ? "\n" : d
        this.i += 2
        continue
      }
      if (c === "$" && s[this.i + 1] === "{") {
        this.i += 2
        const savedPrev = this.prev
        const savedKey = this.pendingKey
        this.prev = "{"
        this.pendingKey = null
        this.parseCode("}")
        this.i++
        this.prev = savedPrev
        this.pendingKey = savedKey
        out += "X"
        placeholders = true
        continue
      }
      out += c
      this.i++
    }
    this.i++
    return { value: out, start, end: this.i, placeholders }
  }
  parseCode(terminator) {
    const s = this.src
    let depth = 0
    while (this.i < s.length) {
      this.skipSpaceAndComments()
      if (this.i >= s.length) return
      const c = s[this.i]
      if (depth === 0 && terminator && c === terminator) return
      if (c === '"' || c === "'") {
        const r = this.readString(c)
        this.emitCodeString(r.value, r.start, r.end, false)
        this.prev = "str"
        continue
      }
      if (c === "`") {
        const r = this.readTemplate()
        this.emitCodeString(r.value, r.start, r.end, r.placeholders)
        this.prev = "str"
        continue
      }
      if (c === "/" && REGEX_PREFIX.has(this.prev)) {
        // regex literal
        let j = this.i + 1
        let inClass = false
        while (j < s.length) {
          const d = s[j]
          if (d === "\\") {
            j += 2
            continue
          }
          if (d === "[") inClass = true
          else if (d === "]") inClass = false
          else if (d === "/" && !inClass) break
          else if (d === "\n") break
          j++
        }
        j++
        while (j < s.length && /[a-z]/i.test(s[j])) j++
        this.i = j
        this.prev = "regex"
        continue
      }
      if (c === "<" && JSX_PREFIX.has(this.prev) && /[A-Za-z>]/.test(s[this.i + 1] || "")) {
        this.parseJsx()
        this.prev = "jsx"
        continue
      }
      if (/[A-Za-z_$]/.test(c)) {
        const m = /^[A-Za-z_$][\w$]*/.exec(s.slice(this.i, this.i + 200))
        const ident = m[0]
        this.i += ident.length
        const nextIdx = this.skipIdx(this.i)
        if (s[nextIdx] === ":" && s[nextIdx + 1] !== ":" && this.prev !== "?") {
          this.pendingKey = ident
        }
        this.lastIdent = ident
        this.prev = ["return", "typeof", "case", "do", "else", "in", "of", "new", "delete", "void", "throw", "yield", "await", "default"].includes(ident) ? ident : "ident"
        continue
      }
      if (/[0-9]/.test(c)) {
        const m = /^[0-9][\w.]*/.exec(s.slice(this.i, this.i + 64))
        this.i += m[0].length
        this.prev = "num"
        continue
      }
      // punctuation
      if (c === "=" && s[this.i + 1] === ">") {
        this.i += 2
        this.prev = "=>"
        continue
      }
      if ((c === "&" && s[this.i + 1] === "&") || (c === "|" && s[this.i + 1] === "|") || (c === "?" && s[this.i + 1] === "?")) {
        this.i += 2
        this.prev = c + c
        continue
      }
      if (c === "(" || c === "[" || c === "{") {
        depth++
        if (c === "(") this.callStack.push(this.prev === "ident" ? this.lastIdent : null)
        this.i++
        this.prev = c
        continue
      }
      if (c === ")" || c === "]" || c === "}") {
        if (depth === 0) {
          // unbalanced: stop so the caller can recover
          if (terminator) return
          this.i++
          continue
        }
        depth--
        if (c === ")") this.callStack.pop()
        if (c === "}") this.pendingKey = null
        this.i++
        this.prev = c === "}" ? "}" : ")"
        if (c === ")" || c === "]") this.prev = "ident"
        continue
      }
      if (c === "," || c === ";") this.pendingKey = null
      this.i++
      this.prev = c === "." ? "." : c
    }
  }
  readJsxName() {
    const m = /^[A-Za-z0-9_$.:-]*/.exec(this.src.slice(this.i, this.i + 200))
    this.i += m[0].length
    return m[0]
  }
  parseJsx() {
    const s = this.src
    const start = this.i
    this.i++ // <
    const tag = this.readJsxName() || "#fragment"
    const b = this.b
    const el = b.open(tag, start)
    // attributes
    for (;;) {
      this.skipSpaceAndComments()
      if (this.i >= s.length) return
      if (s.startsWith("/>", this.i)) {
        this.i += 2
        b.close(undefined, this.i)
        el.end = this.i
        return
      }
      if (s[this.i] === ">") {
        this.i++
        break
      }
      if (s[this.i] === "{") {
        // spread attribute
        this.i++
        const saved = this.attrCtx
        this.attrCtx = { name: "...", el: el.i }
        this.prev = "{"
        this.parseCode("}")
        this.attrCtx = saved
        this.i++
        continue
      }
      const nameStart = this.i
      const m = /^[^\s=/>{]+/.exec(s.slice(this.i, this.i + 200))
      if (!m) {
        this.i++
        continue
      }
      const name = m[0]
      this.i += name.length
      this.skipSpaceAndComments()
      if (s[this.i] !== "=") {
        el.attrs[name] = { value: true, expr: null, offset: nameStart }
        continue
      }
      this.i++
      this.skipSpaceAndComments()
      const v = s[this.i]
      if (v === '"' || v === "'") {
        const end = s.indexOf(v, this.i + 1)
        const raw = s.slice(this.i + 1, end)
        const value = decodeEntities(raw)
        el.attrs[name] = { value, expr: null, offset: nameStart }
        b.addText(value, this.i + 1, this.i + 1, end, { kind: "attr", attr: name, el: el.i })
        this.i = end + 1
      } else if (v === "{") {
        const exprStart = this.i + 1
        this.i++
        const saved = this.attrCtx
        const savedKey = this.pendingKey
        this.attrCtx = { name, el: el.i }
        this.pendingKey = null
        this.prev = "{"
        this.parseCode("}")
        this.attrCtx = saved
        this.pendingKey = savedKey
        const expr = s.slice(exprStart, this.i).trim()
        el.attrs[name] = { value: literalValue(expr), expr, offset: nameStart }
        this.i++
      } else if (v === "<") {
        this.parseJsx()
        el.attrs[name] = { value: null, expr: "<jsx>", offset: nameStart }
      }
    }
    // children
    for (;;) {
      if (this.i >= s.length) return
      if (s.startsWith("</", this.i)) {
        const e = s.indexOf(">", this.i)
        this.i = e + 1
        b.close(undefined, this.i)
        el.end = this.i
        return
      }
      if (s[this.i] === "<") {
        this.parseJsx()
        continue
      }
      if (s[this.i] === "{") {
        this.i++
        const saved = this.attrCtx
        const savedKey = this.pendingKey
        this.attrCtx = null
        this.pendingKey = null
        this.prev = "{"
        this.parseCode("}")
        this.attrCtx = saved
        this.pendingKey = savedKey
        this.i++
        continue
      }
      const textStart = this.i
      while (this.i < s.length && s[this.i] !== "<" && s[this.i] !== "{") this.i++
      const raw = s.slice(textStart, this.i)
      const text = decodeEntities(jsxWhitespace(raw))
      if (text.trim()) b.addText(text, textStart, textStart, this.i, { kind: "text" })
    }
  }
}

function jsxWhitespace(raw) {
  if (!raw.includes("\n")) return raw
  const lines = raw.split("\n")
  const kept = []
  lines.forEach((line, idx) => {
    let l = line
    if (idx !== 0) l = l.replace(/^\s+/, "")
    if (idx !== lines.length - 1) l = l.replace(/\s+$/, "")
    if (l) kept.push(l)
  })
  return kept.join(" ")
}

function literalValue(expr) {
  const t = expr.trim()
  let m = /^"((?:[^"\\]|\\.)*)"$/.exec(t) || /^'((?:[^'\\]|\\.)*)'$/.exec(t)
  if (m) return m[1].replace(/\\(.)/g, "$1")
  m = /^`([^`]*)`$/.exec(t)
  if (m) return m[1].replace(/\$\{[^}]*\}/g, "*")
  return null
}

// ---------------------------------------------------------------------------
// Configuration and project context
// ---------------------------------------------------------------------------

function loadConfig(root, explicit) {
  const file = explicit || path.join(root, "editorial-lint.config.json")
  let cfg = {}
  if (fs.existsSync(file)) cfg = JSON.parse(fs.readFileSync(file, "utf8"))
  const merged = { ...DEFAULTS, ...cfg }
  merged.readability = { ...DEFAULTS.readability, ...(cfg.readability || {}) }
  merged.__file = file
  return merged
}

function parseGuidesConfig(src) {
  // Reads slug, title, metaTitle, dates and related links from a GUIDES array.
  const guides = {}
  const re = /slug:\s*["']([^"']+)["']/g
  let m
  const positions = []
  while ((m = re.exec(src))) positions.push({ slug: m[1], at: m.index })
  positions.forEach((p, idx) => {
    const chunk = src.slice(p.at, idx + 1 < positions.length ? positions[idx + 1].at : src.length)
    const field = (name) => {
      const mm = new RegExp(`\\b${name}:\\s*(["'\`])((?:\\\\.|(?!\\1).)*)\\1`).exec(chunk)
      return mm ? mm[2] : null
    }
    const list = (name) => {
      const mm = new RegExp(`\\b${name}:\\s*\\[([\\s\\S]*?)\\]`).exec(chunk)
      if (!mm) return []
      return [...mm[1].matchAll(/["']([^"']+)["']/g)].map((x) => x[1])
    }
    const hubs = []
    const hm = /relatedHubPages:\s*\[([\s\S]*?)\]\s*,?\s*\n/.exec(chunk)
    if (hm) for (const x of hm[1].matchAll(/href:\s*["']([^"']+)["']/g)) hubs.push(x[1])
    guides[p.slug] = {
      slug: p.slug,
      title: field("title"),
      metaTitle: field("metaTitle"),
      description: field("description"),
      publishedDate: field("publishedDate"),
      updatedDate: field("updatedDate"),
      relatedGuides: list("relatedGuides"),
      relatedHubPages: hubs,
    }
  })
  return guides
}

function buildRoutes(root, cfg) {
  const routes = []
  if (cfg.appDir) {
    const appAbs = path.join(root, cfg.appDir)
    for (const rel of walk(appAbs, appAbs)) {
      if (!/(^|\/)(page|route)\.(tsx|ts|jsx|js|mdx)$/.test(rel) && !/(^|\/)(sitemap|robots|opengraph-image|icon)\.(tsx|ts|js)$/.test(rel)) continue
      let url = "/" + rel.replace(/(^|\/)(page|route)\.(tsx|ts|jsx|js|mdx)$/, "")
      url = url.replace(/\/\([^)]+\)/g, "").replace(/\/+$/, "") || "/"
      if (/(sitemap|robots)\.(tsx|ts|js)$/.test(rel)) url = "/" + rel.replace(/\.(tsx|ts|js)$/, rel.includes("sitemap") ? ".xml" : ".txt")
      routes.push(url)
    }
  }
  if (cfg.publicDir) {
    const pubAbs = path.join(root, cfg.publicDir)
    for (const rel of walk(pubAbs, pubAbs)) routes.push("/" + rel)
  }
  for (const rel of walk(root, root)) {
    if (rel.endsWith(".html") && !(cfg.publicDir && rel.startsWith(cfg.publicDir + "/"))) {
      const url = htmlUrl(rel, cfg)
      if (url) routes.push(url, "/" + rel)
    }
  }
  for (const r of cfg.knownRoutes || []) routes.push(r)
  return [...new Set(routes)]
}

function htmlUrl(rel, cfg) {
  let r = rel
  const rootDir = cfg.htmlRoot && cfg.htmlRoot !== "." ? cfg.htmlRoot.replace(/\/$/, "") + "/" : ""
  if (rootDir && !r.startsWith(rootDir)) return null
  r = r.slice(rootDir.length)
  if (r === "index.html") return "/"
  r = r.replace(/\/index\.html$/, "").replace(/\.html$/, "")
  return "/" + r
}

function fileUrl(rel, cfg) {
  if (rel.endsWith(".html")) return htmlUrl(rel, cfg)
  if (cfg.appDir && rel.startsWith(cfg.appDir + "/") && /\/page\.(tsx|ts|jsx|js|mdx)$/.test(rel)) {
    let url = "/" + rel.slice(cfg.appDir.length + 1).replace(/\/?page\.(tsx|ts|jsx|js|mdx)$/, "")
    url = url.replace(/\/\([^)]+\)/g, "").replace(/\/+$/, "")
    return url || "/"
  }
  return null
}

function routeMatches(route, link) {
  const rs = route.split("/").filter(Boolean)
  const ls = link.split("/").filter(Boolean)
  for (let k = 0; k < rs.length; k++) {
    const r = rs[k]
    if (/^\[\[?\.\.\./.test(r)) return true
    if (k >= ls.length) return false
    const l = ls[k]
    if (/^\[.*\]$/.test(r)) continue
    if (l === "*") continue
    if (r !== l) return false
  }
  return rs.length === ls.length
}

function resolveInternal(link, routes) {
  const clean = link.split("#")[0].split("?")[0].replace(/\/+$/, "") || "/"
  if (clean === "/") return routes.includes("/")
  try {
    if (routes.includes(decodeURIComponent(clean))) return true
  } catch {}
  return routes.some((r) => routeMatches(r, clean))
}

// ---------------------------------------------------------------------------
// Analysis of one file
// ---------------------------------------------------------------------------

const BLOCK_TAGS = new Set(["p", "li", "td", "th", "dd", "dt", "figcaption", "blockquote", "h1", "h2", "h3", "h4", "h5", "h6", "caption", "summary", "label", "address"])

function isProseAttr(name, kind, cfg) {
  if (!name) return true
  if (kind === "html") return ["alt", "title", "aria-label", "content", "placeholder"].includes(name)
  if (cfg.nonProseAttrs.includes(name) || /^aria-/.test(name) || /^on[A-Z]/.test(name) || /^data-/.test(name)) return false
  return true
}

function looksLikeProse(s) {
  const t = s.trim()
  if (!t) return false
  if (/^(\/|https?:|@\/|\.\/|\.\.\/|#|mailto:|tel:)/.test(t) && !/\s/.test(t)) return false
  if (/^[\w.$-]+$/.test(t)) return false
  const tokens = t.split(/\s+/)
  if (tokens.every((x) => /^[a-z0-9:_\-/[\].%!@#()]+$/.test(x)) && tokens.some((x) => x.includes("-") || x.includes(":"))) return false
  return /[A-Za-z]{2,}[^A-Za-z]+[A-Za-z]{2,}/.test(t) || /[A-Za-z]\s*[\u2014\u2013]|[\u2014\u2013]\s*[A-Za-z]/.test(t)
}

function analyze(rel, src, cfg, ctx) {
  const kind = rel.endsWith(".html") || rel.startsWith("url:") ? "html" : "tsx"
  const b = kind === "html" ? parseHtml(src) : new TsxParser(src).parse()
  const els = b.elements
  const facts = cfg.componentFacts || {}

  const proseTexts = b.texts.filter((t) => {
    const anc = t.ancestors.map((a) => els[a].tag.toLowerCase())
    if (anc.some((tag) => tag === "script" || tag === "style" || tag === "code" || tag === "pre" || tag === "svg")) return false
    if (t.kind === "text") return true
    if (t.kind === "attr") {
      if (!isProseAttr(t.attr, kind, cfg)) return false
      const el = els[t.el]
      if (kind === "html" && t.attr === "content" && !(el && /description/i.test(el.attrs.name?.value || el.attrs.property?.value || ""))) return false
      return kind === "html" ? true : looksLikeProse(t.text)
    }
    // code strings and attribute expressions
    if (t.attr && !isProseAttr(t.attr, kind, cfg)) return false
    if (t.key && cfg.nonProseKeys.includes(t.key)) return false
    if (t.call && cfg.nonProseCalls.includes(t.call)) return false
    return looksLikeProse(t.text)
  })

  const blockKey = (ancestors, selfEl, t) => {
    for (let k = ancestors.length - 1; k >= 0; k--) {
      const el = els[ancestors[k]]
      if (BLOCK_TAGS.has(el.tag.toLowerCase())) return `el:${el.i}`
    }
    if (t && (t.kind === "attr" || t.kind === "attrexpr") && t.el >= 0) return `el:${t.el}`
    for (let k = ancestors.length - 1; k >= 0; k--) {
      const el = els[ancestors[k]]
      if (/^[A-Z]/.test(el.tag)) return `el:${el.i}`
    }
    if (selfEl !== undefined && selfEl >= 0) return `el:${selfEl}`
    return t ? `code:${t.offset}` : "root"
  }

  for (const t of proseTexts) t.block = blockKey(t.ancestors, undefined, t)

  // links
  const consts = { ...(cfg.constants || {}) }
  for (const m of src.matchAll(/(?:const|let)\s+([A-Z_][A-Z0-9_]*)\s*=\s*["']([^"']+)["']/g)) consts[m[1]] = m[2]
  const resolveExpr = (attr) => {
    if (!attr) return null
    if (typeof attr.value === "string") return attr.value
    if (!attr.expr) return null
    const e = attr.expr.trim()
    if (consts[e]) return consts[e]
    const tm = /^`([^`]*)`$/.exec(e)
    if (tm) return tm[1].replace(/\$\{[^}]*\}/g, "*")
    return null
  }
  const links = []
  for (const el of els) {
    const isLinkTag = cfg.linkTags.includes(el.tag) || el.tag.toLowerCase() === "a"
    for (const [name, attr] of Object.entries(el.attrs)) {
      if (!(isLinkTag && name === "href") && !(kind === "tsx" && /Href$/.test(name))) continue
      const href = resolveExpr(attr)
      links.push({ href, dynamic: href === null, line: b.line(attr.offset || el.offset), el: el.i, block: blockKey(el.ancestors, el.i), rel: el.attrs.rel?.value || "" })
    }
  }
  // href keys inside code (arrays of links passed to components)
  if (kind === "tsx") {
    for (const t of b.texts) {
      if ((t.key === "href" || /Href$/.test(t.key || "")) && (t.kind === "code" || t.kind === "attrexpr")) {
        const href = t.hasPlaceholders ? t.text.replace(/X/g, "*") : t.text
        links.push({ href, dynamic: false, line: t.line, el: t.el, block: `code:${t.offset}`, rel: "" })
      }
    }
  }

  // component facts
  const provided = { h1: 0, byline: [], links: [], jsonLd: new Set(), evidence: [], video: false, faqVisible: false, dataSourceEls: new Set(), asOf: false, visibleDates: [], headings: [] }
  const guideSlug = (() => {
    const m = /getGuideBySlug\(\s*["']([^"']+)["']\s*\)/.exec(src)
    return m ? m[1] : null
  })()
  const guide = guideSlug && ctx.guides ? ctx.guides[guideSlug] : null
  for (const el of els) {
    const f = facts[el.tag]
    if (!f) continue
    if (f.h1) provided.h1 += f.h1
    if (f.byline) provided.byline.push({ href: f.byline, line: el.line })
    if (f.links) {
      for (const l of f.links) {
        if (l === "$guide.relatedHubPages" && guide) guide.relatedHubPages.forEach((h) => provided.links.push({ href: h, line: el.line }))
        else if (l === "$guide.relatedGuides" && guide) guide.relatedGuides.forEach((g) => provided.links.push({ href: `/guides/${g}`, line: el.line }))
        else if (!l.startsWith("$")) provided.links.push({ href: l, line: el.line })
      }
    }
    if (f.linkAttrs) {
      for (const a of f.linkAttrs) {
        const v = el.attrs[a]
        const href = v ? resolveExpr(v) : null
        if (href) provided.links.push({ href, line: el.line })
      }
    }
    if (f.jsonLd) f.jsonLd.forEach((x) => provided.jsonLd.add(x))
    if (f.evidence) provided.evidence.push({ el, required: f.evidence })
    if (f.video) provided.video = true
    if (f.faqVisible) provided.faqVisible = true
    if (f.dataSource) provided.dataSourceEls.add(el.i)
    if (f.asOf) provided.asOf = true
    if (f.visibleDateModified) provided.visibleDates.push(f.visibleDateModified)
    if (f.headingAttrs) for (const a of f.headingAttrs) if (el.attrs[a]) provided.headings.push({ level: 2, text: String(el.attrs[a].value ?? el.attrs[a].expr ?? ""), line: el.line })
  }
  for (const [call, f] of Object.entries(cfg.callFacts || {})) {
    if (!src.includes(call)) continue
    if (f.jsonLd) f.jsonLd.forEach((x) => provided.jsonLd.add(x))
    if (f.asOf) provided.asOf = true
  }

  const allLinks = [...links, ...provided.links.map((l) => ({ ...l, dynamic: false, block: "provided", el: -1, rel: "" }))]

  // headings
  const headingText = (el) => b.texts.filter((t) => t.ancestors.includes(el.i)).map((t) => t.text).join(" ").replace(/\s+/g, " ").trim()
  const headings = els
    .filter((el) => /^h[1-6]$/i.test(el.tag))
    .map((el) => ({ level: Number(el.tag[1]), text: headingText(el) || resolveExpr({ expr: "" }) || "", line: el.line, el }))
  headings.push(...provided.headings)

  // json-ld
  const jsonLd = { types: new Set(provided.jsonLd), nodes: [], parseErrors: [], inline: [] }
  if (kind === "html") {
    for (const block of b.jsonLd) {
      try {
        const data = JSON.parse(block.raw)
        const queue = Array.isArray(data) ? [...data] : [data]
        while (queue.length) {
          const node = queue.shift()
          if (!node || typeof node !== "object") continue
          if (Array.isArray(node["@graph"])) queue.push(...node["@graph"])
          const types = [].concat(node["@type"] || [])
          types.forEach((ty) => jsonLd.types.add(ty))
          jsonLd.nodes.push({ node, types, line: block.line })
        }
      } catch (e) {
        jsonLd.parseErrors.push({ line: block.line, message: e.message })
      }
    }
  } else {
    for (const m of src.matchAll(/["']@type["']\s*:\s*["']([A-Za-z]+)["']/g)) {
      jsonLd.types.add(m[1])
      // keys of the literal object that holds this @type
      const objStart = src.lastIndexOf("{", m.index)
      let depth = 0
      let end = objStart
      for (let k = objStart; k < src.length; k++) {
        if (src[k] === "{") depth++
        else if (src[k] === "}") {
          depth--
          if (depth === 0) {
            end = k
            break
          }
        }
      }
      const body = src.slice(objStart, end + 1)
      const keys = new Set([...body.matchAll(/(?:^|[,{\s])["']?([A-Za-z@][\w@]*)["']?\s*:/g)].map((x) => x[1]))
      jsonLd.inline.push({ type: m[1], keys, line: b.line(m.index), body })
    }
  }

  const title = (() => {
    if (kind === "html") {
      const t = els.find((el) => el.tag === "title")
      return t ? { text: headingText(t), line: t.line } : null
    }
    if (guide && guide.metaTitle && /\btitle:\s*guide\.metaTitle\b/.test(src)) return { text: guide.metaTitle, line: 1, from: "guides config" }
    const m = /export const metadata[\s\S]*?\btitle:\s*["']([^"']+)["']/.exec(src)
    if (m) return { text: m[1], line: b.line(m.index) }
    return null
  })()

  return { rel, kind, src, b, els, proseTexts, links: allLinks, provided, headings, jsonLd, title, guide, guideSlug }
}

// ---------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------

function dashFinding(text) {
  if (/\u2014/.test(text)) return "em dash"
  if (/\s\u2013\s/.test(text)) return "spaced en dash"
  if (/\s--\s/.test(text)) return "double hyphen"
  return null
}

function isDashDetector(src, text) {
  const before = src.slice(Math.max(0, text.rawStart - 48), text.rawStart)
  return /(?:===|!==|==|!=)\s*$/.test(before) || /\.(?:includes|replace|replaceAll|match|split|search|startsWith|endsWith)\(\s*$/.test(before)
}

function dashSuggestion(text) {
  const pair = /(\S)\s*\u2014\s*([^\u2014.!?]{1,120}?)\s*\u2014\s*(\S)/.exec(text)
  if (pair) return "Paired dashes around an aside: use commas or parentheses."
  if (/\u2014\s*$/.test(text) || /^\s*\u2014/.test(text)) return "Rewrite the sentence or use a colon."
  return "Use a comma, a colon or a period, or rewrite the sentence."
}

function blockTexts(doc) {
  const map = new Map()
  for (const t of doc.proseTexts) {
    if (!map.has(t.block)) map.set(t.block, [])
    map.get(t.block).push(t)
  }
  return map
}

function hostOf(href, cfg) {
  try {
    if (/^https?:\/\//i.test(href)) return new URL(href).hostname.toLowerCase()
  } catch {}
  return null
}

function isPrimary(host, cfg) {
  return host && cfg.primaryDomains.some((d) => host === d || host.endsWith("." + d))
}

function siteHost(cfg) {
  try {
    return cfg.siteUrl ? new URL(cfg.siteUrl).hostname.replace(/^www\./, "") : null
  } catch {
    return null
  }
}

function pageWords(doc) {
  return doc.proseTexts.filter((t) => t.kind !== "attr" || doc.kind === "html").map((t) => t.text).join(" ")
}

function syllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, "")
  if (!w) return 0
  if (w.length <= 3) return 1
  const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "").match(/[aeiouy]{1,2}/g)
  return Math.max(1, groups ? groups.length : 1)
}

const IRREGULAR_PARTICIPLES = "built|done|made|seen|given|taken|known|shown|written|found|held|kept|left|paid|sold|told|run|set|put|cut|read|led|chosen|eaten|drawn|grown|hidden|driven|brought|bought|caught|taught|thought|sent|spent|lost|meant"
const PASSIVE_RE = new RegExp(`\\b(?:is|are|was|were|be|been|being|gets|got)\\s+(?:\\w+ly\\s+)?(?:\\w+ed|${IRREGULAR_PARTICIPLES})\\b`, "i")

function lintDoc(doc, cfg, ctx) {
  const out = []
  const rel = doc.rel
  const push = (rule, line, message, suggestion = "") => {
    const severity = RULES[rule].severity
    out.push({ file: rel, rule, severity, line: line || 1, message, suggestion })
  }
  const isPage = doc.isPage
  const blocks = blockTexts(doc)
  const pageCfg = cfg.pages?.[rel] || {}

  // EL001. Review text and dash detectors stay verbatim. A bare em dash in a
  // template string is still a finding, so an empty table cell cannot sneak back in.
  const reviewCalls = new Set(["stripReviewMarkup", ...(cfg.emDashIgnoreCalls || [])])
  const reviewKeys = new Set(["ownerResponse", "owner_response", "reviewText", ...(cfg.emDashIgnoreKeys || [])])
  for (const t of doc.b.texts) {
    if (t.call && (cfg.nonProseCalls.includes(t.call) || reviewCalls.has(t.call))) continue
    if (t.key && (cfg.nonProseKeys.includes(t.key) || reviewKeys.has(t.key))) continue
    if (t.attr && !isProseAttr(t.attr, doc.kind, cfg)) continue
    const anc = t.ancestors.map((a) => (doc.els[a] && doc.els[a].tag ? doc.els[a].tag.toLowerCase() : ""))
    if (anc.some((tag) => tag === "script" || tag === "style" || tag === "code" || tag === "pre" || tag === "svg")) continue
    if (isDashDetector(doc.src, t)) continue
    const kindOfDash = dashFinding(t.text)
    if (kindOfDash) {
      const snippet = t.text.replace(/\s+/g, " ").trim().slice(0, 90)
      push("EL001", t.line, `${kindOfDash} in prose: "${snippet}"`, dashSuggestion(t.text))
    }
  }

  // EL002
  if (isPage) {
    const primary = new Set()
    for (const l of doc.links) {
      if (!l.href) continue
      const host = hostOf(l.href, cfg)
      if (isPrimary(host, cfg)) primary.add(l.href.replace(/#.*$/, ""))
    }
    if (primary.size < cfg.minPrimaryLinks) {
      push("EL002", 1, `Only ${primary.size} outbound link(s) to a primary source; at least ${cfg.minPrimaryLinks} are required.`, `Link the primary record, for example ${cfg.primaryDomains.slice(0, 3).join(", ")}.`)
    }
  }
  {
    const nouns = cfg.countNouns.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")
    const countRe = new RegExp(`\\b\\d[\\d,]*\\+?\\s+(?:[a-z-]+\\s+){0,2}(?:${nouns})\\b`, "gi")
    const pctRe = /\b\d[\d,.]*\s?(?:%|percent\b)/gi
    const usdRe = /\$\s?\d[\d,.]*/g
    const thresholdRe = new RegExp(`(?:${cfg.thresholdPhrases.map((p) => p.replace(/\s+/g, "\\s+")).join("|")})\\s+$`, "i")
    const linkBlocks = new Set(doc.links.filter((l) => l.el >= 0).map((l) => l.block))
    for (const [key, texts] of blocks) {
      const joined = texts.map((t) => t.text).join(" ")
      const hits = []
      for (const re of [pctRe, usdRe, countRe]) {
        re.lastIndex = 0
        let m
        while ((m = re.exec(joined))) {
          if (thresholdRe.test(joined.slice(Math.max(0, m.index - 20), m.index))) continue
          hits.push(m[0].trim())
        }
      }
      if (!hits.length) continue
      if (linkBlocks.has(key)) continue
      const elIdx = key.startsWith("el:") ? Number(key.slice(3)) : -1
      const chain = elIdx >= 0 ? [...doc.els[elIdx].ancestors, elIdx] : texts[0].ancestors
      const sourced = chain.some((a) => doc.els[a].attrs["data-source"] || doc.provided.dataSourceEls.has(a))
      if (sourced) continue
      // a link nested inside the block element also counts
      if (elIdx >= 0 && doc.links.some((l) => l.el >= 0 && doc.els[l.el].ancestors.includes(elIdx))) continue
      push("EL002", texts[0].line, `Number without a source in the same paragraph: "${hits[0]}"`, "Add a link to the primary record in this paragraph, or a data-source attribute on it.")
    }
  }

  // EL003
  if (isPage && (cfg.evidenceRequiredGlobs ? matchesAny(rel, cfg.evidenceRequiredGlobs) : true)) {
    const dateRe = new RegExp(`(?:${MONTHS.join("|")}) \\d{1,2}, \\d{4}`)
    let ok = false
    const problems = []
    for (const fig of doc.els.filter((el) => el.tag.toLowerCase() === "figure" && el.attrs["data-evidence"] !== undefined)) {
      const inside = doc.els.filter((el) => el.ancestors.includes(fig.i))
      const img = inside.find((el) => doc.kind === "html" ? el.tag === "img" : cfg.imageTags.includes(el.tag))
      const cap = inside.find((el) => el.tag.toLowerCase() === "figcaption")
      const capText = cap ? doc.b.texts.filter((t) => t.ancestors.includes(cap.i)).map((t) => t.text).join(" ") : ""
      const capLink = cap ? inside.some((el) => el.ancestors.includes(cap.i) && (el.tag === "a" || el.tag === "Link") && el.attrs.href) : false
      if (!img) problems.push([fig.line, "Evidence figure has no image."])
      else if (!cap) problems.push([fig.line, "Evidence figure has no figcaption."])
      else if (!capLink && !/https?:\/\//.test(capText)) problems.push([cap.line, "Evidence figcaption has no source URL."])
      else if (!dateRe.test(capText) && doc.kind === "html") problems.push([cap.line, "Evidence figcaption has no capture date in the form Month D, YYYY."])
      else ok = true
    }
    for (const ev of doc.provided.evidence) {
      const missing = ev.required.filter((a) => ev.el.attrs[a] === undefined)
      if (missing.length) problems.push([ev.el.line, `${ev.el.tag} is missing ${missing.join(", ")}.`])
      else {
        const cap = ev.el.attrs.capturedOn
        if (cap && typeof cap.value === "string" && !/^\d{4}-\d{2}-\d{2}$/.test(cap.value)) problems.push([ev.el.line, `capturedOn must be YYYY-MM-DD, got "${cap.value}".`])
        else ok = true
      }
    }
    if (!ok) {
      if (problems.length) problems.forEach(([line, msg]) => push("EL003", line, msg, "Use <figure data-evidence> with an image and a figcaption that holds the source link and the capture date."))
      else push("EL003", 1, "No first-hand evidence figure (<figure data-evidence>) on the page.", "Add a screenshot of the primary record with a figcaption that names the source and the capture date.")
    }
  }

  // EL004
  if (isPage && (cfg.bylineRequiredGlobs ? matchesAny(rel, cfg.bylineRequiredGlobs) : cfg.articleRequiredGlobs ? matchesAny(rel, cfg.articleRequiredGlobs) : true)) {
    let ok = doc.provided.byline.length > 0
    if (!ok) {
      const authorPages = new Set(cfg.authorPages || [])
      for (const l of doc.links) {
        if (l.el < 0 || !l.href) continue
        const el = doc.els[l.el]
        const sel = cfg.bylineSelector || ""
        const relAuthor = /rel=author/.test(sel) && /\bauthor\b/.test(l.rel)
        const toAuthorPage = authorPages.has(l.href.replace(/^https?:\/\/[^/]+/, "").replace(/\/$/, "") || "/")
        const classMatch = [...sel.matchAll(/\.([\w-]+)/g)].some((m) => (el.attrs.class?.value || el.attrs.className?.value || "").split(/\s+/).includes(m[1]))
        if (relAuthor || classMatch) ok = true
        else if (toAuthorPage) {
          const block = doc.proseTexts.filter((t) => t.block === l.block).map((t) => t.text).join(" ")
          if (/\bby\b/i.test(block) || doc.b.texts.some((t) => t.ancestors.includes(el.parent) && /^\s*by\b/i.test(t.text))) ok = true
        }
      }
    }
    if (!ok) push("EL004", 1, "No byline linked to an author or team page.", `Add a byline that links to ${(cfg.authorPages || [])[0] || "the author page"}${/rel=author/.test(cfg.bylineSelector || "") ? ' with rel="author"' : ""}.`)
  }

  // EL005
  if (isPage) {
    if (doc.kind === "html") {
      const mod = doc.jsonLd.nodes.map((n) => n.node.dateModified).find(Boolean)
      if (mod) {
        const iso = String(mod).slice(0, 10)
        const long = isoToLong(iso)
        const visible = doc.b.texts.some((t) => t.text.includes(iso) || (long && t.text.includes(long))) || doc.els.some((el) => el.tag === "time" && String(el.attrs.datetime?.value || "").startsWith(iso))
        if (!visible) push("EL005", doc.jsonLd.nodes.find((n) => n.node.dateModified)?.line, `JSON-LD dateModified ${iso} is not shown on the page.`, `Show "Updated ${long}" near the byline, or correct dateModified.`)
      }
    } else {
      let m = /\bdateModified:\s*([^,\n}]+)/.exec(doc.src)
      for (const [call, f] of Object.entries(cfg.callFacts || {})) {
        if (m || f.dateModifiedArg === undefined) continue
        const at = doc.src.indexOf(call)
        if (at === -1) continue
        const args = splitArgs(doc.src, at + call.length)
        if (args[f.dateModifiedArg]) m = { 1: args[f.dateModifiedArg], index: at }
      }
      if (m) {
        const expr = m[1].trim()
        const visibleExprs = [...doc.provided.visibleDates]
        for (const el of doc.els.filter((e) => e.tag === "time")) if (el.attrs.dateTime) visibleExprs.push(el.attrs.dateTime.expr || el.attrs.dateTime.value)
        const norm = (s) => String(s || "").replace(/\s+/g, "")
        if (!visibleExprs.some((v) => norm(v) === norm(expr) || norm(expr).endsWith(norm(v)))) {
          push("EL005", doc.b.line(m.index), `dateModified (${expr}) is not shown on the page.`, "Render the same date visibly, for example in the guide header.")
        }
      }
    }
    if (ctx.git && ctx.gitBase) checkDateBump(doc, cfg, ctx, push)
  }

  // EL006
  if (isPage) {
    const h1s = doc.headings.filter((h) => h.level === 1).length + doc.provided.h1
    if (h1s !== 1) push("EL006", 1, `Page has ${h1s} H1 headings; exactly one is required.`, "Keep one H1 and demote the others.")
    if (doc.title) {
      const len = doc.title.text.length
      if (len < 30 || len > 65) push("EL006", doc.title.line, `Title is ${len} characters ("${doc.title.text}"); keep it between 30 and 65.`, "Rewrite the title to 30 to 65 characters.")
    } else if (doc.kind === "html") push("EL006", 1, "Page has no <title>.", "Add a 30 to 65 character title.")
    const h1Text = [doc.title?.text, ...doc.headings.filter((h) => h.level === 1).map((h) => h.text), doc.guide?.title].filter(Boolean).join(" ").toLowerCase()
    const bait = cfg.clickbaitWords.find((w) => new RegExp(`\\b${w.replace(/'/g, "['\u2019]")}\\b`, "i").test(h1Text))
    if (bait) push("EL006", doc.title?.line || 1, `Clickbait word in the title or H1: "${bait}".`, "State what the page covers instead.")
  }

  // EL007
  if (isPage) {
    const h1El = doc.els.find((el) => el.tag.toLowerCase() === "h1") || doc.els.find((el) => cfg.componentFacts?.[el.tag]?.h1)
    if (h1El) {
      const after = doc.proseTexts.filter((t) => t.offset > h1El.offset && !t.ancestors.includes(-1) && !(doc.els[t.el] && /^h1$/i.test(doc.els[t.el].tag))).sort((a, c) => a.offset - c.offset)
      const firstWords = after.map((t) => t.text).join(" ").split(/\s+/).filter(Boolean).slice(0, 70).join(" ")
      const entities = (pageCfg.entity || (pageCfg.queries || [])[0]?.split(/\s+/).filter((w) => w.length > 3 && !["nyc", "best", "near", "with"].includes(w.toLowerCase())) || []).map((e) => e.toLowerCase())
      const lower = firstWords.toLowerCase()
      if (entities.length && !entities.some((e) => lower.includes(e))) push("EL007", h1El.line, `The first 70 words after the H1 do not name the primary entity (${entities.join(", ")}).`, "Open with a sentence that names the subject and answers the query.")
      const answer = splitSentences(firstWords).some((s) => /\b(is|are|has|have|was|were|holds|hold|lists|list|shows|show|means|covers|ranks|names|gives|serve|serves|carry|carries)\b/i.test(s))
      if (!answer) push("EL007", h1El.line, "No direct answer sentence in the first 70 words after the H1.", "Put a plain answer sentence right under the H1.")
    }
  }

  // EL008
  if (isPage) {
    const queries = ctx.queriesFor(rel)
    const subheads = doc.headings.filter((h) => h.level === 2 || h.level === 3).map((h) => h.text.toLowerCase())
    for (const q of queries) {
      const parts = q.split(/\s+(?:and|vs\.?|versus|or|with)\s+/i)
      if (parts.length < 2) continue
      for (const part of parts) {
        const toks = words(part).filter((w) => w.length > 2 && !["nyc", "the", "best", "for", "near", "how"].includes(w))
        if (!toks.length) continue
        const covered = subheads.some((h) => toks.filter((tk) => h.includes(tk.replace(/s$/, ""))).length >= Math.ceil(toks.length / 2))
        if (!covered) push("EL008", 1, `Query "${q}": the part "${part}" has no H2 or H3 of its own.`, `Add a section heading for "${part}".`)
      }
    }
  }

  // EL009
  if (isPage && ctx.corpus) {
    const mine = ctx.shingles(rel, doc)
    if (mine.size >= 20) {
      for (const [other, set] of ctx.corpus) {
        if (other === rel || set.size < 20) continue
        let inter = 0
        for (const s of mine) if (set.has(s)) inter++
        const jac = inter / (mine.size + set.size - inter)
        if (jac > cfg.duplicateThreshold) push("EL009", 1, `Near-duplicate of ${other} (5-word shingle Jaccard ${jac.toFixed(2)}).`, "Merge the pages or rewrite one with its own data and angle.")
      }
    }
  }

  // EL010
  for (const t of doc.proseTexts) {
    for (const phrase of cfg.fillerPhrases) {
      const re = new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['\u2019]")}`, "i")
      if (re.test(t.text)) push("EL010", t.line, `Filler phrase "${phrase}".`, "Say the plain thing.")
    }
  }

  // EL011
  const url = doc.url || ""
  if ((cfg.promiseScopes || []).some((s) => url === s || url.startsWith(s + "/") || rel.includes(s.replace(/^\//, "")))) {
    for (const t of doc.proseTexts) {
      for (const p of cfg.promisePatterns) {
        const m = new RegExp(p, "i").exec(t.text)
        if (m) push("EL011", t.line, `Traffic, ranking or AI-citation promise: "${m[0]}".`, "Describe what the listing or badge is, not outcomes it cannot promise.")
      }
    }
  }

  // EL012
  {
    const linkBlocks = new Set(doc.links.filter((l) => l.el >= 0).map((l) => l.block))
    for (const t of doc.proseTexts) {
      for (const p of cfg.healthClaimPatterns) {
        const m = new RegExp(p, "i").exec(t.text)
        if (!m) continue
        const chain = t.ancestors
        const sourced = linkBlocks.has(t.block) || chain.some((a) => doc.els[a].attrs["data-source"])
        if (!sourced) push("EL012", t.line, `Health claim without a source: "${m[0]}".`, "Cite a primary source (NIH, FDA, a peer-reviewed study) in the same paragraph, or remove the claim.")
      }
    }
  }

  // EL013
  {
    const text = pageWords(doc)
    const sents = splitSentences(text)
    const ws = words(text)
    if (ws.length >= cfg.readability.minWords && sents.length) {
      const syl = ws.reduce((a, w) => a + syllables(w), 0)
      const grade = 0.39 * (ws.length / sents.length) + 11.8 * (syl / ws.length) - 15.59
      if (grade > cfg.readability.maxGrade) push("EL013", 1, `Flesch-Kincaid grade ${grade.toFixed(1)} is above ${cfg.readability.maxGrade}.`, "Use shorter sentences and plainer words.")
      const passive = sents.filter((s) => PASSIVE_RE.test(s)).length
      if (passive / sents.length > cfg.readability.maxPassiveShare) push("EL013", 1, `${Math.round((passive / sents.length) * 100)}% of sentences are passive (limit ${Math.round(cfg.readability.maxPassiveShare * 100)}%).`, "Name who does the action.")
    }
    for (const t of doc.proseTexts) {
      for (const s of splitSentences(t.text)) {
        const n = s.split(/\s+/).length
        if (n > cfg.readability.maxSentenceWords) push("EL013", t.line, `Sentence of ${n} words: "${s.slice(0, 70)}..."`, "Split it into two sentences.")
      }
    }
  }

  // EL014
  {
    const imgs = doc.els.filter((el) => (doc.kind === "html" ? el.tag === "img" : cfg.imageTags.includes(el.tag)))
    imgs.forEach((el, idx) => {
      const a = el.attrs
      if (a.alt === undefined) push("EL014", el.line, "Image has no alt attribute.", "Describe the image in alt, or use alt=\"\" for decoration.")
      const sized = (a.width !== undefined && a.height !== undefined) || (a.fill !== undefined && a.sizes !== undefined)
      if (!sized) push("EL014", el.line, "Image has no width and height.", "Set width and height so the layout does not shift.")
      if (el.tag === "img") {
        const loading = a.loading?.value
        const eager = loading === "eager" || a.fetchpriority || a.fetchPriority
        if (idx > 0 && loading !== "lazy" && !eager) push("EL014", el.line, "Image below the first one is not loading=\"lazy\".", "Add loading=\"lazy\".")
      } else if (a.loading?.value === "eager" && !a.priority && idx > 0) {
        push("EL014", el.line, "Image below the first one is loaded eagerly.", "Drop loading=\"eager\".")
      }
      checkScreenshot(doc, el, a.src, cfg, ctx, push)
    })
    for (const ev of doc.provided.evidence) checkScreenshot(doc, ev.el, ev.el.attrs.src, cfg, ctx, push, true)
  }

  // EL015
  if (isPage) {
    for (const e of doc.jsonLd.parseErrors) push("EL015", e.line, `JSON-LD does not parse: ${e.message}`, "Fix the JSON syntax.")
    const types = doc.jsonLd.types
    const needsArticle = cfg.articleRequiredGlobs ? matchesAny(rel, cfg.articleRequiredGlobs) : doc.kind === "html"
    if (needsArticle) {
      const articleTypes = ["Article", "BlogPosting", "NewsArticle", "TechArticle", "WebPage"]
      if (!articleTypes.some((t) => types.has(t))) push("EL015", 1, "No Article or WebPage JSON-LD.", "Add Article JSON-LD with author, datePublished and dateModified.")
      else {
        if (doc.kind === "html") {
          const node = doc.jsonLd.nodes.find((n) => n.types.some((t) => articleTypes.includes(t)))
          for (const f of ["author", "datePublished", "dateModified"]) if (node && !node.node[f]) push("EL015", node.line, `${node.types[0]} JSON-LD is missing ${f}.`, `Add ${f}.`)
        } else {
          const inline = doc.jsonLd.inline.find((n) => articleTypes.includes(n.type))
          if (inline) for (const f of ["author", "datePublished", "dateModified"]) if (!inline.keys.has(f)) push("EL015", inline.line, `${inline.type} JSON-LD is missing ${f}.`, `Add ${f}.`)
        }
      }
    }
    const embedsVideo = doc.provided.video || doc.els.some((el) => el.tag === "video" || (el.tag === "iframe" && /youtube|vimeo/i.test(String(el.attrs.src?.value || el.attrs.src?.expr || ""))))
    const videoFields = ["name", "description", "thumbnailUrl", "uploadDate", "embedUrl", "duration"]
    if (embedsVideo && !types.has("VideoObject")) push("EL015", 1, "Page embeds a video but has no VideoObject JSON-LD.", `Add VideoObject with ${videoFields.join(", ")}.`)
    if (doc.kind === "html") {
      for (const n of doc.jsonLd.nodes.filter((x) => x.types.includes("VideoObject"))) {
        const missing = videoFields.filter((f) => !n.node[f])
        if (missing.length) push("EL015", n.line, `VideoObject is missing ${missing.join(", ")}.`, "Fill every VideoObject field.")
      }
    } else {
      for (const n of doc.jsonLd.inline.filter((x) => x.type === "VideoObject")) {
        const missing = videoFields.filter((f) => !n.keys.has(f))
        if (missing.length) push("EL015", n.line, `VideoObject is missing ${missing.join(", ")}.`, "Fill every VideoObject field.")
      }
    }
    if (types.has("FAQPage")) {
      const visible = doc.provided.faqVisible || doc.headings.some((h) => /frequently asked|\bfaqs?\b/i.test(h.text)) || doc.els.some((el) => /faq/i.test(String(el.attrs.id?.value || "")))
      if (!visible) push("EL015", 1, "FAQPage JSON-LD without a visible FAQ section.", "Show the questions on the page or drop FAQPage.")
    }
  }

  // EL016
  if (isPage) {
    const text = pageWords(doc)
    const timeBound = cfg.timeBoundPatterns.some((p) => new RegExp(p, "i").test(text)) || /\b\d[\d,.]*\s?%/.test(text)
    const hasAsOf = doc.provided.asOf || cfg.asOfPatterns.some((p) => new RegExp(p, "i").test(text)) || (cfg.asOfCalls || []).some((c) => doc.src.includes(c))
    if (timeBound && !hasAsOf) push("EL016", 1, "Time-bound data with no \"as of\" date.", 'Add "Data as of Month D, YYYY" next to the figures.')
  }

  // EL017
  {
    const host = siteHost(cfg)
    for (const l of doc.links) {
      if (!l.href || l.el < 0 && l.block === "provided") continue
      let href = l.href
      if (host && /^https?:\/\//i.test(href)) {
        const h = hostOf(href, cfg)
        if (h && h.replace(/^www\./, "") === host) href = href.replace(/^https?:\/\/[^/]+/, "") || "/"
      }
      if (!href.startsWith("/") || href.startsWith("//")) {
        if (/^https?:\/\//i.test(href) && ctx.net) ctx.externals.push({ file: rel, line: l.line, href })
        continue
      }
      if ((cfg.ignoreLinkPrefixes || []).some((p) => href.startsWith(p))) continue
      if (ctx.routes && !resolveInternal(href, ctx.routes)) push("EL017", l.line, `Internal link does not resolve: ${href}`, "Point the link at an existing page.")
    }
    for (const l of doc.links.filter((x) => x.block === "provided" && x.href && x.href.startsWith("/"))) {
      if (ctx.routes && !resolveInternal(l.href, ctx.routes)) push("EL017", l.line, `Linked page from shared layout does not resolve: ${l.href}`, "Fix the related link in the config.")
    }
  }

  // EL018
  if (isPage && ctx.plan) {
    const pageUrl = doc.url
    for (const q of pageCfg.queries || []) {
      const urls = ctx.plan.get(normQuery(q))
      if (!urls) push("EL018", 1, `Target query "${q}" is not in the content plan.`, `Add "${q}" -> ${pageUrl} to the content plan.`)
      else if (urls.size > 1) push("EL018", 1, `Target query "${q}" maps to ${urls.size} URLs: ${[...urls].join(", ")}.`, "Keep one URL per query.")
      else if (pageUrl && [...urls][0].replace(/\/$/, "") !== pageUrl.replace(/\/$/, "")) push("EL018", 1, `Target query "${q}" belongs to ${[...urls][0]} in the plan, not this page.`, "Update the plan or the page's target queries.")
    }
    const claimants = ctx.queryClaimants
    for (const q of pageCfg.queries || []) {
      const others = (claimants.get(normQuery(q)) || []).filter((f) => f !== rel)
      if (others.length) push("EL018", 1, `Target query "${q}" is also claimed by ${others.join(", ")}.`, "Keep one page per query.")
    }
  }

  // EL019
  if (isPage && ctx.clusters) {
    const myUrl = doc.url
    const myLinks = doc.links.filter((l) => l.href).map((l) => l.href.replace(/^https?:\/\/[^/]+/, "").split("#")[0].replace(/\/$/, "") || "/")
    const linksTo = (target) => myLinks.some((h) => h === target.replace(/\/$/, "") || routeMatches(target, h) || routeMatches(h.replace(/\*/g, "[x]"), target))
    for (const c of ctx.clusters) {
      if (myUrl && routeMatches(c.pillar.replace(/\*/g, "[x]"), myUrl) && c.pillar.split("/").length === myUrl.split("/").length) {
        for (const s of c.supporting) if (!linksTo(s)) push("EL019", 1, `Pillar page does not link to supporting page ${s}.`, `Link to ${s} from the pillar.`)
      }
      for (const s of c.supporting) {
        if (myUrl && (myUrl === s || routeMatches(s.replace(/\*/g, "[x]"), myUrl)) && !linksTo(c.pillar)) push("EL019", 1, `Supporting page does not link back to its pillar ${c.pillar}.`, `Add a link to ${c.pillar}.`)
      }
    }
  }

  return out
}

function splitArgs(src, from) {
  // Top-level arguments of a call whose "(" was just consumed.
  const args = []
  let depth = 0
  let cur = ""
  for (let k = from; k < src.length; k++) {
    const c = src[k]
    if (c === "(" || c === "[" || c === "{") depth++
    if (c === ")" || c === "]" || c === "}") {
      if (depth === 0) {
        if (cur.trim()) args.push(cur.trim())
        return args
      }
      depth--
    }
    if (c === "," && depth === 0) {
      args.push(cur.trim())
      cur = ""
      continue
    }
    cur += c
  }
  return args
}

function checkScreenshot(doc, el, srcAttr, cfg, ctx, push, isEvidence = false) {
  if (!srcAttr) return
  const src = typeof srcAttr.value === "string" ? srcAttr.value : null
  if (!src) return
  const inEvidenceFigure = isEvidence || el.ancestors.some((a) => doc.els[a].tag.toLowerCase() === "figure" && doc.els[a].attrs["data-evidence"] !== undefined)
  const isShot = inEvidenceFigure || (cfg.screenshotPathPrefixes || []).some((p) => src.includes(p))
  if (!isShot) return
  if (!/\.webp(\?|$)/i.test(src)) push("EL014", el.line, `Screenshot is not WebP: ${src}`, "Convert the screenshot to WebP.")
  if (src.startsWith("/") && ctx.root) {
    const base = cfg.publicDir ? path.join(ctx.root, cfg.publicDir) : path.join(ctx.root, cfg.htmlRoot || ".")
    const candidates = [path.join(base, src), path.join(path.dirname(path.join(ctx.root, doc.rel)), src)]
    const found = candidates.find((p) => fs.existsSync(p))
    if (!found) push("EL014", el.line, `Screenshot file not found: ${src}`, "Add the file or fix the path.")
    else if (fs.statSync(found).size >= cfg.screenshotMaxBytes) push("EL014", el.line, `Screenshot is ${Math.round(fs.statSync(found).size / 1024)} KB; keep it under ${Math.round(cfg.screenshotMaxBytes / 1024)} KB.`, "Crop it or lower the WebP quality.")
  } else if (!src.startsWith("/") && !/^https?:/.test(src) && ctx.root) {
    const p = path.join(path.dirname(path.join(ctx.root, doc.rel)), src)
    if (fs.existsSync(p) && fs.statSync(p).size >= cfg.screenshotMaxBytes) push("EL014", el.line, `Screenshot is ${Math.round(fs.statSync(p).size / 1024)} KB; keep it under ${Math.round(cfg.screenshotMaxBytes / 1024)} KB.`, "Crop it or lower the WebP quality.")
  }
}

function normQuery(q) {
  return q.toLowerCase().replace(/\s+/g, " ").trim()
}

// EL005, second half: a dateModified change with fewer than 50 visible words changed.
function checkDateBump(doc, cfg, ctx, push) {
  const rel = doc.rel
  const baseSrc = gitShow(ctx, ctx.gitBase, rel)
  if (baseSrc === null) return // new file, nothing to compare
  let baseDate = null
  let curDate = null
  if (doc.kind === "html") {
    const get = (s) => {
      const m = /"dateModified"\s*:\s*"([^"]+)"/.exec(s)
      return m ? m[1] : null
    }
    baseDate = get(baseSrc)
    curDate = get(doc.src)
  } else {
    const m1 = /\bdateModified:\s*["']([^"']+)["']/.exec(baseSrc)
    const m2 = /\bdateModified:\s*["']([^"']+)["']/.exec(doc.src)
    baseDate = m1 ? m1[1] : null
    curDate = m2 ? m2[1] : null
    if (doc.guideSlug && cfg.guidesConfig) {
      const baseGuides = gitShow(ctx, ctx.gitBase, cfg.guidesConfig)
      if (baseGuides && ctx.guides) {
        const before = parseGuidesConfig(baseGuides)[doc.guideSlug]
        const after = ctx.guides[doc.guideSlug]
        if (before && after) {
          baseDate = before.updatedDate || before.publishedDate
          curDate = after.updatedDate || after.publishedDate
        }
      }
    }
  }
  if (!curDate || baseDate === curDate) return
  const baseDoc = analyze(rel, baseSrc, cfg, ctx)
  const count = (d) => {
    const m = new Map()
    for (const w of words(pageWords(d))) m.set(w, (m.get(w) || 0) + 1)
    return m
  }
  const a = count(baseDoc)
  const c = count(doc)
  let changed = 0
  for (const [w, n] of c) changed += Math.max(0, n - (a.get(w) || 0))
  for (const [w, n] of a) changed += Math.max(0, n - (c.get(w) || 0))
  if (changed < 50) push("EL005", 1, `dateModified moved from ${baseDate} to ${curDate} but only ${changed} visible words changed: date bump without substantive change.`, "Keep the old date, or make the content change that justifies the new one.")
}

function gitShow(ctx, base, rel) {
  try {
    return execFileSync("git", ["show", `${base}:${rel}`], { cwd: ctx.root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 32 * 1024 * 1024 })
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// Runner
// ---------------------------------------------------------------------------

function buildContext(root, cfg, opts) {
  const ctx = { root, net: Boolean(opts.net), externals: [] }
  ctx.routes = opts.noRoutes ? null : buildRoutes(root, cfg)
  if (cfg.guidesConfig && fs.existsSync(path.join(root, cfg.guidesConfig))) ctx.guides = parseGuidesConfig(fs.readFileSync(path.join(root, cfg.guidesConfig), "utf8"))
  // content plan
  const plan = new Map()
  let planEntries = []
  if (cfg.contentPlan) {
    const p = typeof cfg.contentPlan === "string" ? path.join(root, cfg.contentPlan) : null
    const data = p ? (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : null) : cfg.contentPlan
    if (data) {
      planEntries = Array.isArray(data) ? data : Array.isArray(data.queries) ? data.queries : Object.entries(data.queries || {}).map(([query, url]) => ({ query, url }))
      for (const e of planEntries) {
        const k = normQuery(e.query)
        if (!plan.has(k)) plan.set(k, new Set())
        plan.get(k).add(e.url)
      }
      ctx.plan = plan
    }
  }
  ctx.queryClaimants = new Map()
  for (const [file, pc] of Object.entries(cfg.pages || {})) {
    for (const q of pc.queries || []) {
      const k = normQuery(q)
      if (!ctx.queryClaimants.has(k)) ctx.queryClaimants.set(k, [])
      ctx.queryClaimants.get(k).push(file)
    }
  }
  ctx.queriesFor = (rel) => {
    const own = cfg.pages?.[rel]?.queries || []
    return own
  }
  // clusters
  const clusters = [...(cfg.clusters || []).map((c) => ({ pillar: c.pillar, supporting: [...(c.supporting || [])] }))]
  for (const [file, pc] of Object.entries(cfg.pages || {})) {
    if (!pc.pillar) continue
    const url = fileUrl(file, cfg)
    if (!url) continue
    let c = clusters.find((x) => x.pillar === pc.pillar)
    if (!c) clusters.push((c = { pillar: pc.pillar, supporting: [] }))
    if (!c.supporting.includes(url)) c.supporting.push(url)
  }
  ctx.clusters = clusters
  // git
  if (!opts.noGit) {
    try {
      execFileSync("git", ["rev-parse", "--verify", cfg.baseBranch], { cwd: root, stdio: "ignore" })
      ctx.git = true
      ctx.gitBase = cfg.baseBranch
    } catch {
      ctx.git = false
    }
  }
  // duplicate corpus
  const shingleCache = new Map()
  ctx.shingles = (rel, doc) => {
    if (shingleCache.has(rel)) return shingleCache.get(rel)
    const ws = words(pageWords(doc))
    const set = new Set()
    for (let k = 0; k + cfg.shingleSize <= ws.length; k++) set.add(ws.slice(k, k + cfg.shingleSize).join(" "))
    shingleCache.set(rel, set)
    return set
  }
  return ctx
}

function loadCorpus(root, cfg, ctx, files) {
  const corpus = new Map()
  for (const rel of files) {
    if (!matchesAny(rel, cfg.pageGlobs)) continue
    try {
      const doc = analyze(rel, fs.readFileSync(path.join(root, rel), "utf8"), cfg, ctx)
      corpus.set(rel, ctx.shingles(rel, doc))
    } catch {}
  }
  ctx.corpus = corpus
}

function changedFiles(root, cfg) {
  const out = new Set()
  const run = (args) => {
    try {
      return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split("\n").filter(Boolean)
    } catch {
      return []
    }
  }
  let base = cfg.baseBranch
  const mb = run(["merge-base", base, "HEAD"])
  if (mb.length) base = mb[0]
  for (const f of run(["diff", "--name-only", "--diff-filter=ACMR", base])) out.add(f)
  for (const f of run(["ls-files", "--others", "--exclude-standard"])) out.add(f)
  return [...out]
}

function lintFiles(root, cfg, files, opts) {
  const ctx = buildContext(root, cfg, opts)
  const corpusFiles = opts.corpusFiles || walk(root, root).filter((f) => matchesAny(f, cfg.contentGlobs))
  loadCorpus(root, cfg, ctx, corpusFiles)
  const findings = []
  for (const rel of files) {
    const abs = path.join(root, rel)
    if (!fs.existsSync(abs)) continue
    let src = fs.readFileSync(abs, "utf8")
    if (opts.fix) {
      const fixed = applyFixes(rel, src, cfg, ctx)
      if (fixed !== src) {
        fs.writeFileSync(abs, fixed)
        src = fixed
      }
    }
    const doc = analyze(rel, src, cfg, ctx)
    doc.isPage = matchesAny(rel, cfg.pageGlobs)
    doc.url = fileUrl(rel, cfg)
    let fileFindings = lintDoc(doc, cfg, ctx)
    const dashOnly = (cfg.dashGlobs || []).length && matchesAny(rel, cfg.dashGlobs) && !matchesAny(rel, cfg.contentGlobs)
    if (dashOnly) fileFindings = fileFindings.filter((f) => f.rule === "EL001")
    findings.push(...fileFindings)
  }
  if (opts.newOnly && ctx.git) {
    const prior = new Set()
    for (const rel of files) {
      const baseSrc = gitShow(ctx, ctx.gitBase, rel)
      if (baseSrc == null) continue
      const baseDoc = analyze(rel, baseSrc, cfg, ctx)
      baseDoc.isPage = matchesAny(rel, cfg.pageGlobs)
      baseDoc.url = fileUrl(rel, cfg)
      for (const f of lintDoc(baseDoc, cfg, ctx)) {
        if (f.rule === "EL001") continue
        prior.add(`${f.file}\0${f.rule}\0${f.message}`)
      }
    }
    const kept = findings.filter((f) => f.rule === "EL001" || !prior.has(`${f.file}\0${f.rule}\0${f.message}`))
    findings.length = 0
    findings.push(...kept)
  }
  // content plan: one URL per query, checked once per run
  if (ctx.plan && cfg.contentPlan && typeof cfg.contentPlan === "string") {
    for (const [q, urls] of ctx.plan) if (urls.size > 1) findings.push({ file: cfg.contentPlan, rule: "EL018", severity: "error", line: 1, message: `Query "${q}" maps to ${urls.size} URLs: ${[...urls].join(", ")}.`, suggestion: "Keep one URL per query." })
  }
  return { findings, ctx }
}

async function checkExternal(ctx, findings) {
  const seen = new Map()
  for (const e of ctx.externals) {
    if (!seen.has(e.href)) {
      seen.set(e.href, (async () => {
        const ac = new AbortController()
        const timer = setTimeout(() => ac.abort(), 12000)
        try {
          let res = await fetch(e.href, { method: "HEAD", redirect: "manual", signal: ac.signal })
          if (res.status === 405 || res.status === 403) res = await fetch(e.href, { method: "GET", redirect: "manual", signal: ac.signal })
          return res.status
        } catch (err) {
          return `error ${err.name}`
        } finally {
          clearTimeout(timer)
        }
      })())
    }
    const status = await seen.get(e.href)
    if (!(typeof status === "number" && status >= 200 && status < 400)) findings.push({ file: e.file, rule: "EL017", severity: "error", line: e.line, message: `External link returned ${status}: ${e.href}`, suggestion: "Replace or remove the link." })
  }
}

function applyFixes(rel, src, cfg, ctx) {
  // Safe EL001 fixes only: a pair of spaced dashes around an aside becomes a pair of commas.
  const doc = analyze(rel, src, cfg, ctx)
  const edits = []
  for (const t of doc.proseTexts) {
    const raw = src.slice(t.rawStart, t.rawEnd)
    const re = /(\w) (?:\u2014|--|\u2013) ([^\u2014\u2013.!?;:]{1,80}?[\w)]) (?:\u2014|--|\u2013) (\w)/g
    if (!re.test(raw)) continue
    re.lastIndex = 0
    const fixed = raw.replace(re, "$1, $2, $3")
    if (fixed !== raw) edits.push({ start: t.rawStart, end: t.rawEnd, text: fixed })
  }
  edits.sort((a, b) => b.start - a.start)
  let out = src
  for (const e of edits) out = out.slice(0, e.start) + e.text + out.slice(e.end)
  return out
}

function report(findings, asJson) {
  if (asJson) {
    process.stdout.write(JSON.stringify(findings, null, 2) + "\n")
    return
  }
  const byFile = new Map()
  for (const f of findings) {
    if (!byFile.has(f.file)) byFile.set(f.file, [])
    byFile.get(f.file).push(f)
  }
  for (const [file, list] of byFile) {
    console.log(`\n${file}`)
    list.sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule))
    for (const f of list) {
      console.log(`  ${String(f.line).padStart(4)}  ${f.severity === "error" ? "error" : "warn "}  ${f.rule}  ${f.message}`)
      if (f.suggestion) console.log(`              ${f.suggestion}`)
    }
  }
  const errors = findings.filter((f) => f.severity === "error").length
  const warns = findings.length - errors
  const perRule = {}
  for (const f of findings) perRule[f.rule] = (perRule[f.rule] || 0) + 1
  console.log(`\n${errors} error(s), ${warns} warning(s) in ${byFile.size} file(s).${Object.keys(perRule).length ? " By rule: " + Object.entries(perRule).sort().map(([r, n]) => `${r} ${n}`).join(", ") : ""}`)
}

function expandArgs(root, cfg, args) {
  const all = walk(root, root)
  const out = new Set()
  for (const a of args) {
    const rel = toPosix(path.relative(root, path.resolve(root, a)))
    if (fs.existsSync(path.join(root, rel)) && fs.statSync(path.join(root, rel)).isFile()) out.add(rel)
    else if (fs.existsSync(path.join(root, rel)) && fs.statSync(path.join(root, rel)).isDirectory()) walk(path.join(root, rel), root).filter((f) => /\.(html|tsx|ts|mdx)$/.test(f)).forEach((f) => out.add(f))
    else all.filter((f) => globToRegex(a).test(f)).forEach((f) => out.add(f))
  }
  return [...out]
}

async function main(argv) {
  const opts = { json: false, fix: false, changed: false, net: false, newOnly: false, url: null, selfTest: false, config: null, root: process.cwd() }
  const positional = []
  for (let k = 0; k < argv.length; k++) {
    const a = argv[k]
    if (a === "--json") opts.json = true
    else if (a === "--fix") opts.fix = true
    else if (a === "--changed") opts.changed = true
    else if (a === "--new-only") opts.newOnly = true
    else if (a === "--net") opts.net = true
    else if (a === "--self-test") opts.selfTest = true
    else if (a === "--url") opts.url = argv[++k]
    else if (a === "--config") opts.config = argv[++k]
    else if (a === "--root") opts.root = path.resolve(argv[++k])
    else if (a === "--base") opts.base = argv[++k]
    else if (a === "--help" || a === "-h") {
      console.log("Usage: node scripts/editorial-lint.mjs [files or globs] [--json] [--fix] [--changed] [--net] [--url URL] [--base REF] [--config FILE] [--self-test]")
      return 0
    } else positional.push(a)
  }
  if (opts.selfTest) return selfTest()
  const root = opts.root
  const cfg = loadConfig(root, opts.config)
  if (opts.base) cfg.baseBranch = opts.base
  let findings = []
  if (opts.url) {
    const res = await fetch(opts.url)
    const html = await res.text()
    const ctx = buildContext(root, cfg, { noRoutes: true, noGit: true, net: opts.net })
    const doc = analyze(`url:${opts.url}`, html, cfg, ctx)
    doc.isPage = true
    doc.url = new URL(opts.url).pathname
    findings = lintDoc(doc, cfg, ctx).map((f) => ({ ...f, file: opts.url }))
    if (opts.net) {
      const host = new URL(opts.url).origin
      for (const l of doc.links) if (l.href && l.href.startsWith("/")) ctx.externals.push({ file: opts.url, line: l.line, href: host + l.href })
      await checkExternal(ctx, findings)
    }
  } else {
    let files
    const wanted = (rel) => matchesAny(rel, cfg.contentGlobs) || matchesAny(rel, cfg.dashGlobs || [])
    if (opts.changed) files = changedFiles(root, cfg).filter(wanted)
    else if (positional.length) files = expandArgs(root, cfg, positional)
    else files = walk(root, root).filter(wanted)
    if (!files.length) {
      if (!opts.json) console.log(opts.changed ? "No changed content files." : "No content files matched.")
      else console.log("[]")
      return 0
    }
    const r = lintFiles(root, cfg, files, opts)
    findings = r.findings
    if (opts.net) await checkExternal(r.ctx, findings)
  }
  report(findings, opts.json)
  return findings.some((f) => f.severity === "error") ? 1 : 0
}

// ---------------------------------------------------------------------------
// Self-test
// ---------------------------------------------------------------------------

function selfTest() {
  const fixDir = path.join(SCRIPT_DIR, "__fixtures__", "editorial-lint")
  const cfg = loadConfig(fixDir, path.join(fixDir, "fixture.config.json"))
  const files = fs.readdirSync(fixDir)
  let failures = 0
  let passes = 0
  const check = (label, ok, detail) => {
    if (ok) passes++
    else {
      failures++
      console.log(`FAIL ${label}${detail ? `: ${detail}` : ""}`)
    }
  }
  for (const rule of Object.keys(RULES)) {
    const pass = files.find((f) => f.startsWith(`${rule}.pass.`))
    const fail = files.find((f) => f.startsWith(`${rule}.fail.`))
    check(`${rule} has fixtures`, Boolean(pass && fail))
    if (!pass || !fail) continue
    const corpusFor = (f) => [f, ...files.filter((x) => x.startsWith(`${rule}.twin.`))]
    for (const [f, expectFail] of [[pass, false], [fail, true]]) {
      const { findings } = lintFiles(fixDir, cfg, [f], { corpusFiles: corpusFor(f), noGit: true })
      const hits = findings.filter((x) => x.rule === rule)
      check(`${rule} ${expectFail ? "fails" : "passes"} on ${f}`, expectFail ? hits.length > 0 : hits.length === 0, hits.map((h) => h.message).join(" | ") || "no finding")
    }
  }
  // TSX fixtures: expected rules are declared in a header comment.
  const tsxDir = path.join(fixDir, "tsx")
  if (fs.existsSync(tsxDir)) {
    for (const f of fs.readdirSync(tsxDir)) {
      const src = fs.readFileSync(path.join(tsxDir, f), "utf8")
      const expect = /@expect-fail\s+([A-Z0-9, ]+)/.exec(src)?.[1].split(/[ ,]+/).filter(Boolean) || []
      const clean = /@expect-pass\s+([A-Z0-9, ]+)/.exec(src)?.[1].split(/[ ,]+/).filter(Boolean) || []
      const { findings } = lintFiles(fixDir, cfg, [`tsx/${f}`], { corpusFiles: [], noGit: true })
      for (const r of expect) check(`tsx/${f} fails ${r}`, findings.some((x) => x.rule === r))
      for (const r of clean) check(`tsx/${f} passes ${r}`, !findings.some((x) => x.rule === r), findings.filter((x) => x.rule === r).map((x) => x.message).join(" | "))
    }
  }
  // EL005 date bump check against a throwaway git repository.
  try {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "editorial-lint-"))
    const git = (...args) => execFileSync("git", args, { cwd: tmp, stdio: "ignore" })
    git("init", "-q")
    git("config", "user.email", "lint@example.com")
    git("config", "user.name", "lint")
    const page = fs.readFileSync(path.join(fixDir, "EL005.pass.html"), "utf8")
    fs.writeFileSync(path.join(tmp, "page.html"), page)
    git("add", ".")
    git("commit", "-qm", "base")
    git("branch", "lint-base")
    const bumped = page.replace(/"dateModified":\s*"[^"]+"/, '"dateModified": "2026-12-20"').replace(/December 1, 2026/g, "December 20, 2026")
    fs.writeFileSync(path.join(tmp, "page.html"), bumped)
    const tmpCfg = { ...cfg, baseBranch: "lint-base" }
    const r1 = lintFiles(tmp, tmpCfg, ["page.html"], { corpusFiles: [] })
    check("EL005 flags a date bump without a content change", r1.findings.some((x) => x.rule === "EL005" && /date bump/.test(x.message)))
    const extra = Array.from({ length: 70 }, (_, k) => `new${k}`).join(" ")
    fs.writeFileSync(path.join(tmp, "page.html"), bumped.replace("</main>", `<p>${extra}</p></main>`))
    const r2 = lintFiles(tmp, tmpCfg, ["page.html"], { corpusFiles: [] })
    check("EL005 accepts a date change with a real content change", !r2.findings.some((x) => x.rule === "EL005" && /date bump/.test(x.message)), r2.findings.filter((x) => x.rule === "EL005").map((x) => x.message).join(" | "))
    fs.rmSync(tmp, { recursive: true, force: true })
  } catch (e) {
    check("EL005 git fixture", false, e.message)
  }
  // --fix only rewrites paired dashes.
  {
    const ctx = buildContext(fixDir, cfg, { noRoutes: true, noGit: true })
    const fixed = applyFixes("x.html", "<p>The grade \u2014 an A in this case \u2014 is posted.</p><p>One dash \u2014 left alone.</p>", cfg, ctx)
    check("--fix turns paired dashes into commas", fixed.includes("The grade, an A in this case, is posted."), fixed)
    check("--fix leaves a single dash for a person", fixed.includes("One dash \u2014 left alone."), fixed)
  }
  console.log(`self-test: ${passes} passed, ${failures} failed`)
  return failures ? 1 : 0
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === SCRIPT_PATH
if (isMain) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (err) => {
      console.error(err)
      process.exit(2)
    }
  )
}

export { analyze, lintDoc, parseHtml, TsxParser, loadConfig, RULES }
