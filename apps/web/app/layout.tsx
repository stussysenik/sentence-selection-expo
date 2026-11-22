import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { UIProvider } from '../components/ui-provider'
import '@unocss/reset/tailwind.css'
import './uno.generated.css'
import './globals.css'

export const metadata: Metadata = {
  title: 'Sentence selection',
  description: 'Grounded answers made of selected sentences and citations',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <UIProvider>{children}</UIProvider>
      </body>
    </html>
  )
}
