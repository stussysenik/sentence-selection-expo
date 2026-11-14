import { STRATEGY_OPTIONS } from '../lib/strategy-options'
import { useRetrieval } from '../lib/retrieval-context'

export function StrategyControl() {
  const { strategy, setStrategy } = useRetrieval()

  return (
    // biome-ignore lint/a11y/useSemanticElements: button group with aria-label; a fieldset would change the layout contract
    <div className="strategy" role="group" aria-label="Strategy">
      <span className="strategy-label">Strategy</span>
      {STRATEGY_OPTIONS.map((option) => {
        const active = strategy === option.value
        return (
          <button
            key={option.value}
            type="button"
            className="strategy-option"
            data-active={active}
            aria-pressed={active}
            onClick={() => setStrategy(option.value)}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
