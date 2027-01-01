import { defineStore } from 'pinia'
import type { ArtworkVersion, Paginated } from '~/types'

interface ArtworkState {
  versions: ArtworkVersion[]
  loading: boolean
  error: string | null
  uploading: boolean
}

/** JobFile file types that belong to the artwork version chain. */
const ARTWORK_TYPES = new Set(['artwork', 'customer_upload', 'broker_revision', 'print_ready'])

function mapJobFile(raw: Record<string, unknown>, index: number, total: number): ArtworkVersion {
  const status = String(raw.status ?? '')
  let reviewStatus: ArtworkVersion['review_status'] = 'pending'
  if (['manager_review', 'under_review', 'revision_requested'].includes(status)) reviewStatus = 'in_review'
  else if (['manager_approved', 'approved', 'proof_approved'].includes(status)) reviewStatus = 'approved'
  else if (['manager_rejected', 'rejected', 'proof_rejected'].includes(status)) reviewStatus = 'rejected'
  return {
    id: Number(raw.id ?? 0),
    version: Number(raw.version ?? 1),
    file_name: String(raw.original_filename ?? ''),
    file_reference: String(raw.original_filename ?? ''),
    file_url: (raw.download_url as string | null) ?? null,
    content_type: null,
    size_bytes: null,
    uploaded_by: null,
    uploaded_at: String(raw.created_at ?? ''),
    review_status: reviewStatus,
    approval_status:
      reviewStatus === 'approved'
        ? 'approved'
        : reviewStatus === 'rejected'
          ? 'rejected'
          : reviewStatus === 'in_review'
            ? 'pending'
            : 'not_requested',
    handover_status: raw.file_type === 'print_ready' ? 'sent_to_printer' : 'not_sent',
    is_active: index === total - 1,
    was_sent_to_printer: raw.file_type === 'print_ready',
    note: (raw.notes as string | null) || null,
  }
}

/**
 * Artwork store.
 *
 * Reads the canonical `GET /managed-jobs/<pk>/files/` list (JobFile rows) and
 * projects the artwork version chain out of it. Version records are
 * append-only: replacing artwork adds a version and never destroys history.
 */
export const useArtworkStore = defineStore('artwork', {
  state: (): ArtworkState => ({
    versions: [],
    loading: false,
    error: null,
    uploading: false,
  }),

  getters: {
    active: (s) => s.versions.find((v) => v.is_active) ?? null,
    sentToPrinter: (s) => s.versions.some((v) => v.was_sent_to_printer),
  },

  actions: {
    async fetchVersions(jobId: number) {
      this.loading = true
      this.error = null
      try {
        const api = useApi()
        const data = await api.get<Record<string, unknown>[] | Paginated<Record<string, unknown>>>(
          `/managed-jobs/${jobId}/files/`,
        )
        const rows = Array.isArray(data) ? data : data.results
        const artworkRows = rows.filter((row) => ARTWORK_TYPES.has(String(row.file_type ?? '')))
        this.versions = artworkRows.map((row, index) => mapJobFile(row, index, artworkRows.length))
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Could not load artwork.'
        throw err
      } finally {
        this.loading = false
      }
    },

    async upload(jobId: number, file: File, note?: string) {
      this.uploading = true
      this.error = null
      try {
        const api = useApi()
        const form = new FormData()
        form.append('file', file)
        if (note) form.append('note', note)
        const version = await api.upload<ArtworkVersion>(
          `/managed-jobs/${jobId}/files/artwork/`,
          form,
        )
        this.versions = [version, ...this.versions]
        return version
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Artwork upload failed.'
        throw err
      } finally {
        this.uploading = false
      }
    },

    async uploadProof(jobId: number, file: File) {
      this.uploading = true
      this.error = null
      try {
        const api = useApi()
        const form = new FormData()
        form.append('file', file)
        return await api.upload(`/managed-jobs/${jobId}/files/proofs/`, form)
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Proof upload failed.'
        throw err
      } finally {
        this.uploading = false
      }
    },

    async approve(jobId: number, fileId: number) {
      const api = useApi()
      return api.post(`/job-files/${fileId}/approve/`, { job: jobId })
    },

    async reject(jobId: number, fileId: number, reason: string) {
      const api = useApi()
      return api.post(`/job-files/${fileId}/reject/`, { reason })
    },

    async markPrintReady(fileId: number) {
      const api = useApi()
      return api.post(`/job-files/${fileId}/mark-print-ready/`)
    },

    async requestRevision(fileId: number, note: string) {
      const api = useApi()
      return api.post(`/job-files/${fileId}/request-revision/`, { note })
    },
  },
})
