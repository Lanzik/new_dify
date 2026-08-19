'use client'

import { cn } from '@langgenius/dify-ui/cn'
import { useTranslation } from 'react-i18next'

const chipClassName =
  'flex h-8 items-center whitespace-nowrap rounded-lg border-[0.5px] px-2 text-[13px] leading-4 outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-state-accent-solid'

type WorkspaceScopeFilterProps = {
  value: boolean
  onChange: (value: boolean) => void
}

export function WorkspaceScopeFilter({ value, onChange }: WorkspaceScopeFilterProps) {
  const { t } = useTranslation()

  return (
    <div className="flex items-center gap-1 rounded-lg border-[0.5px] border-components-panel-border bg-components-panel-bg p-0.5">
      <button
        type="button"
        className={cn(
          chipClassName,
          value
            ? 'border-transparent bg-components-panel-bg-blur text-text-secondary shadow-xs'
            : 'border-transparent bg-transparent text-text-tertiary hover:bg-state-base-hover',
        )}
        aria-pressed={value}
        onClick={() => onChange(true)}
      >
        {t(($) => $['studio.filters.allWorkspaces'], { ns: 'app' })}
      </button>
      <button
        type="button"
        className={cn(
          chipClassName,
          !value
            ? 'border-transparent bg-components-panel-bg-blur text-text-secondary shadow-xs'
            : 'border-transparent bg-transparent text-text-tertiary hover:bg-state-base-hover',
        )}
        aria-pressed={!value}
        onClick={() => onChange(false)}
      >
        {t(($) => $['studio.filters.currentWorkspace'], { ns: 'app' })}
      </button>
    </div>
  )
}
