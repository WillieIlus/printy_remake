// Artwork upload rules through the real workflow service. Run with: yarn test:artwork
// The prototype stores file metadata only (name, type, size). Contents are never stored.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { simulateAction } from '../app/services/mock/workflow.ts'

const seedPath = fileURLToPath(new URL('../app/data/mock-data.json', import.meta.url))
const fresh = (): any => JSON.parse(readFileSync(seedPath, 'utf8'))
const artwork = (d: any, id: string) => d.artwork.filter((a: any) => a.jobId === id).sort((a: any, b: any) => b.version - a.version)
const MB = 1024 * 1024

async function attempt(d: any, jobId: string, payload: any): Promise<string | null> {
  const buyer = d.jobs.find((j: any) => j.id === jobId).buyerId
  try { await simulateAction(d, buyer, jobId, 'upload_artwork', payload); return null } catch (error) { return error instanceof Error ? error.message : String(error) }
}

describe('artwork upload: recorded metadata', () => {
  it('records the real file type and size, not a fixed sample', async () => {
    const d = fresh()
    assert.equal(await attempt(d, 'job-05', { fileName: 'poster.png', fileSize: 2.5 * MB }), null)
    const v = artwork(d, 'job-05')[0]
    assert.equal(v.fileName, 'poster.png')
    assert.equal(v.fileType, 'PNG')
    assert.equal(v.size, '2.5 MB')
    assert.equal(v.reviewState, 'under_review')
  })

  it('records "Size not recorded" when no size is supplied, instead of inventing one', async () => {
    const d = fresh()
    assert.equal(await attempt(d, 'job-05', { fileName: 'flyer.pdf' }), null)
    assert.equal(artwork(d, 'job-05')[0].size, 'Size not recorded')
  })

  it('shows small files in KB', async () => {
    const d = fresh()
    assert.equal(await attempt(d, 'job-05', { fileName: 'logo.eps', fileSize: 300 * 1024 }), null)
    assert.equal(artwork(d, 'job-05')[0].size, '300 KB')
  })
})

describe('artwork upload: refused cases change nothing', () => {
  it('rejects a file over 50 MB', async () => {
    const d = fresh(); const before = JSON.stringify(d.artwork)
    assert.match(String(await attempt(d, 'job-05', { fileName: 'huge.pdf', fileSize: 51 * MB })), /50 MB or smaller/)
    assert.equal(JSON.stringify(d.artwork), before)
  })
  it('accepts exactly 50 MB', async () => {
    const d = fresh()
    assert.equal(await attempt(d, 'job-05', { fileName: 'edge.pdf', fileSize: 50 * MB }), null)
  })
  it('rejects an empty file', async () => {
    const d = fresh(); const before = JSON.stringify(d.artwork)
    assert.match(String(await attempt(d, 'job-05', { fileName: 'empty.pdf', fileSize: 0 })), /empty/)
    assert.equal(JSON.stringify(d.artwork), before)
  })
  it('rejects an unsupported type', async () => {
    const d = fresh()
    assert.match(String(await attempt(d, 'job-05', { fileName: 'notes.docx', fileSize: MB })), /PDF, AI, EPS, PNG or JPG/)
  })
  it('keeps the quote-stage gate: no upload before the quotation is accepted', async () => {
    const d = fresh(); const before = JSON.stringify(d.artwork)
    assert.match(String(await attempt(d, 'job-01', { fileName: 'early.pdf', fileSize: MB })), /not available at this stage/)
    assert.equal(JSON.stringify(d.artwork), before)
  })
  it('keeps the review gate: no second upload while a version is under review', async () => {
    const d = fresh(); const before = JSON.stringify(d.artwork)
    assert.match(String(await attempt(d, 'job-04', { fileName: 'again.pdf', fileSize: MB })), /already awaiting manager review/)
    assert.equal(JSON.stringify(d.artwork), before)
  })
})
