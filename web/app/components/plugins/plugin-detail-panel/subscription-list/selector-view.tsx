'use client'
import type { TriggerSubscription } from '@/app/components/workflow/block-selector/types'
import { cn } from '@langgenius/dify-ui/cn'
import { RiCheckLine, RiDeleteBinLine, RiWebhookLine } from '@remixicon/react'
import * as React from 'react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import ActionButton from '@/app/components/base/action-button'
import CopyFeedback from '@/app/components/base/copy-feedback'
import { Infotip } from '@/app/components/base/infotip'
import { CreateSubscriptionButton } from './create'
import { CreateButtonType } from './create/types'
import { DeleteConfirm } from './delete-confirm'
import { getPluginTriggerEndpointId } from './get-plugin-trigger-endpoint-id'
import { useSubscriptionList } from './use-subscription-list'

type SubscriptionSelectorProps = {
  selectedId?: string
  onSelect?: ({ id, name }: { id: string; name: string }) => void
}

export const SubscriptionSelectorView: React.FC<SubscriptionSelectorProps> = ({
  selectedId,
  onSelect,
}) => {
  const { t } = useTranslation()
  const { subscriptions } = useSubscriptionList()
  const [deletedSubscription, setDeletedSubscription] = useState<TriggerSubscription | null>(null)
  const subscriptionCount = subscriptions?.length || 0

  return (
    <div className="w-[400px] p-1">
      {subscriptionCount > 0 && (
        <div className="mr-1.5 ml-7 flex h-8 items-center justify-between">
          <div className="flex shrink-0 items-center gap-1">
            <span className="system-sm-semibold-uppercase text-text-secondary">
              {t(($) => $['subscription.listNum'], { ns: 'pluginTrigger', num: subscriptionCount })}
            </span>
            <Infotip
              aria-label={t(($) => $['subscription.list.tip'], { ns: 'pluginTrigger' })}
              className="size-3.5"
            >
              {t(($) => $['subscription.list.tip'], { ns: 'pluginTrigger' })}
            </Infotip>
          </div>
          <CreateSubscriptionButton buttonType={CreateButtonType.ICON_BUTTON} shape="circle" />
        </div>
      )}
      <div className="max-h-[320px] overflow-y-auto">
        {subscriptions?.map((subscription) => {
          const triggerId = getPluginTriggerEndpointId(subscription.endpoint)
          const endpointLabel = subscription.endpoint || triggerId

          return (
            <div
              key={subscription.id}
              className={cn(
                'group flex w-full items-start justify-between rounded-lg p-1 text-left transition-colors',
                'hover:bg-state-base-hover has-[.subscription-delete-btn:hover]:bg-state-destructive-hover!',
                selectedId === subscription.id && 'bg-state-base-hover',
              )}
            >
              <button
                type="button"
                aria-label={subscription.name}
                className="min-w-0 flex-1 text-left"
                onClick={() => onSelect?.(subscription)}
              >
                <div className="flex items-center">
                  {selectedId === subscription.id && (
                    <RiCheckLine className="mr-2 size-4 shrink-0 text-text-accent" />
                  )}
                  <RiWebhookLine
                    className={cn(
                      'mr-1.5 size-3.5 shrink-0 text-text-secondary',
                      selectedId !== subscription.id && 'ml-6',
                    )}
                  />
                  <span className="truncate system-md-regular leading-6 text-text-secondary">
                    {subscription.name}
                  </span>
                </div>
                {endpointLabel && (
                  <div
                    className={cn(
                      'mt-0.5 truncate system-xs-regular text-text-tertiary',
                      selectedId === subscription.id ? 'ml-6' : 'ml-12',
                    )}
                    title={subscription.endpoint || endpointLabel}
                  >
                    {triggerId
                      ? t(($) => $['subscription.list.item.triggerId'], {
                          ns: 'pluginTrigger',
                          id: triggerId,
                        })
                      : endpointLabel}
                  </div>
                )}
              </button>
              <div className="flex shrink-0 items-center gap-0.5 pt-0.5">
                {subscription.endpoint && (
                  <div
                    className="hidden group-hover:flex"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <CopyFeedback content={subscription.endpoint} />
                  </div>
                )}
                <ActionButton
                  onClick={(e) => {
                    e.stopPropagation()
                    setDeletedSubscription(subscription)
                  }}
                  className="subscription-delete-btn hidden text-text-tertiary group-hover:flex hover:bg-state-destructive-hover hover:text-text-destructive"
                >
                  <RiDeleteBinLine className="size-4" />
                </ActionButton>
              </div>
            </div>
          )
        })}
      </div>
      {deletedSubscription && (
        <DeleteConfirm
          onClose={(deleted) => {
            if (deleted) onSelect?.({ id: '', name: '' })
            setDeletedSubscription(null)
          }}
          isShow={!!deletedSubscription}
          currentId={deletedSubscription.id}
          currentName={deletedSubscription.name}
          workflowsInUse={deletedSubscription.workflows_in_use}
        />
      )}
    </div>
  )
}
