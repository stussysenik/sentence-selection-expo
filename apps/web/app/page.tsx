import { AskSurface } from '../components/ask-surface'

export default function Page() {
  return (
    <main className="page">
      <h1 className="text-xl leading-7">Sentence selection</h1>
      <p className="mt-2 text-sm leading-5 text-muted">
        Ask a question. The answer is the exact sentences selected from retrieved
        sources.
      </p>
      <div className="mt-6">
        <AskSurface />
      </div>
    </main>
  )
}
