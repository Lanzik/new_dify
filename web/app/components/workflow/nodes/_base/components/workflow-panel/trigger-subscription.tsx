import type { FC } from 'react'
import type { SimpleSubscription } from '@/app/components/plugins/plugin-detail-panel/subscription-list'
import { CreateSubscriptionButton } from '@/app/components/plugins/plugin-detail-panel/subscription-list/create'
import { CreateButtonType } from '@/app/components/plugins/plugin-detail-panel/subscription-list/create/types'
import { SubscriptionSelectorEntry } from '@/app/components/plugins/plugin-detail-panel/subscription-list/selector-entry'
import { useSubscriptionList } from '@/app/components/plugins/plugin-detail-panel/subscription-list/use-subscription-list'

type TriggerSubscriptionProps = {
  subscriptionIdSelected?: string
  onSubscriptionChange: (v: SimpleSubscription, callback?: () => void) => void
  children: React.ReactNode
}

export const TriggerSubscription: FC<TriggerSubscriptionProps> = ({
  subscriptionIdSelected,
  onSubscriptionChange,
  children,
}) => {
  const { subscriptions } = useSubscriptionList()
  const subscriptionCount = subscriptions?.length || 0

  return (
    <div className="flex flex-col gap-1 px-4 pr-3">
      <div className="flex items-center justify-between">{children}</div>
      {subscriptionCount > 0 ? (
        <div className="flex justify-end pb-1">
          <SubscriptionSelectorEntry
            selectedId={subscriptionIdSelected}
            onSelect={onSubscriptionChange}
          />
        </div>
      ) : (
        <div className="pb-1">
          <CreateSubscriptionButton buttonType={CreateButtonType.FULL_BUTTON} />
        </div>
      )}
    </div>
  )
}
