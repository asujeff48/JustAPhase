/**
 * Non-Docker fallback. Railway uses the Dockerfile (Caddy on $PORT), same as SkyAbove.
 * `npm start` serves the built app on $PORT for a plain Node service.
 */
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('./dist/', import.meta.url))
const port = Number(process.env.PORT) || 3000

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
}

function resolveFile(pathname) {
  const decoded = decodeURIComponent(pathname.split('?')[0])
  const rel = decoded.endsWith('/') ? `${decoded}index.html` : decoded
  const cleaned = normalize(rel).replace(/^(\.\.[/\\])+/, '')
  const file = join(root, cleaned)
  if (!file.startsWith(root)) return null
  return file
}

const server = createServer((req, res) => {
  let file = resolveFile(req.url || '/')
  if (!file || !existsSync(file) || statSync(file).isDirectory()) {
    file = join(root, 'index.html')
  }
  if (!existsSync(file)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('Build the app first: npm run build')
    return
  }
  const ext = extname(file)
  res.writeHead(200, {
    'Content-Type': types[ext] ?? 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
  })
  createReadStream(file).pipe(res)
})

server.listen(port, '0.0.0.0', () => {
  console.log(`Just a Phase listening on ${port}`)
})
