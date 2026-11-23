import type { Metadata } from 'next'
import { UploadClient } from '../../components/upload-client'

export const metadata: Metadata = {
  title: 'Magic upload',
  description: 'Turn any file into verifiable evidence',
}

export default function FilesPage() {
  return (
    <main className="page-wide">
      <h1 className="text-xl leading-7">Magic upload</h1>
      <p className="mt-2 text-sm leading-5 text-muted">
        Drop a file to build an evidence set. Every sentence keeps its pointer,
        source version, and capture time.
      </p>
      <div className="mt-6">
        <UploadClient />
      </div>
      <div className="ad-slot mt-4">
        <span>Sponsored</span>
        <span className="mono">slot:footer</span>
      </div>
    </main>
  )
}
