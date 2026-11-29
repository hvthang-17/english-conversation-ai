import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const problems = []
const globalCss = readFileSync(join(root, 'src/app/styles/global.css'), 'utf8')
for (const name of ['font-size-meta', 'font-size-caption']) {
  if (!new RegExp(`--${name}\\s*:`).test(globalCss)) problems.push(`global.css: thiếu token --${name}`)
}
let filesChecked = 0
function check(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) { check(path); continue }
    if (!entry.name.endsWith('.css')) continue
    filesChecked++
    const css = readFileSync(path, 'utf8')
    const name = relative(root, path).replaceAll('\\', '/')
    for (const match of css.matchAll(/font-size\s*:\s*0?\.(?:75|8125|875)rem\b/g)) {
      const selector = css.slice(css.lastIndexOf('}', match.index) + 1, css.lastIndexOf('{', match.index))
      // The mobile brand name is a responsive logo treatment, not metadata.
      if (selector.includes('.brand-name')) continue
      problems.push(`${name}:${css.slice(0, match.index).split('\n').length}: dùng token chữ phụ thay cho cỡ rem viết trực tiếp`)
    }
    if (name === 'src/features/conversation/styles/practice-chat.css') {
      for (const match of css.matchAll(/^[ \t]*\.pronunciation-[\w-]+/gm)) {
        problems.push(`${name}:${css.slice(0, match.index).split('\n').length}: selector điểm phát âm phải nằm dưới .practice-chat`)
      }
    }
  }
}
check(join(root, 'src/app'))
check(join(root, 'src/features'))
if (problems.length) {
  process.stderr.write(problems.join('\n') + '\n')
  process.exitCode = 1
} else {
  process.stdout.write(`UI consistency: ${filesChecked} stylesheet đạt kiểm tra token và phạm vi selector.\n`)
}
