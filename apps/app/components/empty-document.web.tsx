export function EmptyDocument() {
  return (
    <section className="empty" aria-label="Retrieval results">
      <div className="empty-header">
        <span className="label">Query</span>
        <span className="empty-value">No query</span>
      </div>
      <div className="empty-rule" />
      <dl className="empty-grid">
        <div className="empty-cell">
          <dt className="label">Prompts</dt>
          <dd className="empty-value">0</dd>
        </div>
        <div className="empty-cell">
          <dt className="label">Selected</dt>
          <dd className="empty-value">0</dd>
        </div>
        <div className="empty-cell">
          <dt className="label">Rejected</dt>
          <dd className="empty-value">0</dd>
        </div>
        <div className="empty-cell">
          <dt className="label">Sources</dt>
          <dd className="empty-value">0</dd>
        </div>
      </dl>
    </section>
  )
}
