// Gera dist/Editor-de-Visual-Novel-<versão>.zip: a engine para Windows, sem
// instalador. Uso: npm run build:testes (ADR-0055).
import { execFileSync, execSync } from 'node:child_process'
import { readFileSync, renameSync, rmSync } from 'node:fs'

const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const pasta = 'Editor de Visual Novel'
const zip = `Editor-de-Visual-Novel-${version}.zip`

rmSync('dist/win-unpacked', { recursive: true, force: true })
execSync('npx electron-builder --win dir --config electron-builder-testes.yml', { stdio: 'inherit' })
rmSync(`dist/${pasta}`, { recursive: true, force: true })
renameSync('dist/win-unpacked', `dist/${pasta}`)
rmSync(`dist/${zip}`, { force: true })
// O tar do Windows também escreve .zip.
execFileSync(`${process.env.SystemRoot}\\System32\\tar.exe`, ['-a', '-cf', zip, pasta], {
  cwd: 'dist',
  stdio: 'inherit'
})
console.log(`Pronto: dist/${zip}`)
