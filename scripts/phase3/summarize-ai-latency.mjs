import { readFile } from 'node:fs/promises'

const fields = ['httpMs', 'admissionMs', 'providerMs', 'validationMs', 'completionMs', 'applicationMs']
for (const file of process.argv.slice(2)) {
  const input = await readFile(file, 'utf8')
  const rows = [...input.matchAll(/^AI_LATENCY (.+)$/gm)].map(match => JSON.parse(match[1]))
  if (rows.length !== 5) throw Error(`${file}: expected five task summaries`)
  console.log(file)
  for (const { task, samples, errors } of rows) {
    const summary = Object.fromEntries(fields.map(field => {
      const ordered = samples.map(row => field === 'applicationMs' ? row.httpMs - row.providerMs : row[field]).sort((a, b) => a - b)
      const middle = Math.floor(ordered.length / 2)
      const median = ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2
      return [field, [median, ordered[Math.ceil(ordered.length * 0.95) - 1]].map(value => Number(value.toFixed(2)))]
    }))
    console.log(JSON.stringify({ task, n: samples.length, errors, calls: samples.reduce((sum, row) => sum + row.calls, 0), ...summary }))
  }
}
