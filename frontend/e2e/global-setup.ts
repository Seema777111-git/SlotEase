import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Every run starts from the same demo data, so tests that book real slots never fill a day. */
export default function globalSetup() {
  const here = dirname(fileURLToPath(import.meta.url))
  const backend = join(here, '..', '..', 'backend')
  const python = [join(backend, '.venv', 'Scripts', 'python.exe'), join(backend, '.venv', 'bin', 'python')].find(existsSync)
  if (!python) throw new Error('backend virtualenv not found; create it before running e2e tests')
  execFileSync(python, ['-m', 'app.seed_demo'], { cwd: backend, stdio: 'ignore' })
}
