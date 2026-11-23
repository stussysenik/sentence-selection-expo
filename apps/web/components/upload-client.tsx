'use client'

import { demoFiles, type UploadState } from '@repo/ui'
import { UploadSurface } from '@repo/ui/upload-web'
import { useState } from 'react'

export function UploadClient() {
  const [state, setState] = useState<UploadState>('success')

  return <UploadSurface files={demoFiles} state={state} onStateChange={setState} />
}
