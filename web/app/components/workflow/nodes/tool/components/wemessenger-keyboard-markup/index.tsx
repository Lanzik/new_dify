'use client'
import type { FC } from 'react'
import type { ToolVarInputs } from '../../types'
import type {
  InlineButtonAction,
  KeyboardButtonDraft,
  KeyboardMarkupDraft,
  KeyboardMarkupMode,
  KeyboardRowDraft,
} from './types'
import { Button } from '@langgenius/dify-ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectTrigger,
} from '@langgenius/dify-ui/select'
import { Switch } from '@langgenius/dify-ui/switch'
import * as React from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Input from '@/app/components/base/input'
import {
  applyWemessengerKeyboardMarkup,
  createEmptyKeyboardButton,
  createEmptyKeyboardRow,
  keyboardMarkupDraftSignature,
  parseWemessengerKeyboardMarkup,
} from './utils'

type Props = Readonly<{
  readOnly: boolean
  value: ToolVarInputs
  onChange: (value: ToolVarInputs) => void
}>

const WemessengerKeyboardMarkupEditor: FC<Props> = ({ readOnly, value, onChange }) => {
  const { t } = useTranslation()
  const externalDraft = useMemo(
    () => parseWemessengerKeyboardMarkup(value.message_markup_json),
    [value.message_markup_json],
  )
  const [draft, setDraft] = useState(externalDraft)
  const externalSignature = useMemo(
    () => keyboardMarkupDraftSignature(externalDraft),
    [externalDraft],
  )

  useEffect(() => {
    setDraft((current) => {
      if (keyboardMarkupDraftSignature(current) !== externalSignature)
        return externalDraft
      return current
    })
  }, [externalDraft, externalSignature])

  const updateDraft = useCallback(
    (nextDraft: KeyboardMarkupDraft) => {
      setDraft(nextDraft)
      if (keyboardMarkupDraftSignature(externalDraft) !== keyboardMarkupDraftSignature(nextDraft))
        onChange(applyWemessengerKeyboardMarkup(value, nextDraft))
    },
    [externalDraft, onChange, value],
  )

  const handleModeChange = useCallback(
    (mode: KeyboardMarkupMode) => {
      updateDraft({
        ...draft,
        mode,
        rows: draft.rows.length > 0 ? draft.rows : [createEmptyKeyboardRow()],
      })
    },
    [draft, updateDraft],
  )

  const handleRowButtonsChange = useCallback(
    (rowIndex: number, buttons: KeyboardButtonDraft[]) => {
      updateDraft({
        ...draft,
        rows: draft.rows.map((row, index) =>
          index === rowIndex ? { ...row, buttons } : row,
        ),
      })
    },
    [draft, updateDraft],
  )

  const handleButtonChange = useCallback(
    (rowIndex: number, buttonIndex: number, patch: Partial<KeyboardButtonDraft>) => {
      const row = draft.rows[rowIndex]
      if (!row)
        return
      handleRowButtonsChange(
        rowIndex,
        row.buttons.map((button, index) =>
          index === buttonIndex ? { ...button, ...patch } : button,
        ),
      )
    },
    [draft.rows, handleRowButtonsChange],
  )

  const handleAddRow = useCallback(() => {
    updateDraft({
      ...draft,
      rows: [...draft.rows, createEmptyKeyboardRow()],
    })
  }, [draft, updateDraft])

  const handleRemoveRow = useCallback(
    (rowIndex: number) => {
      if (draft.rows.length <= 1)
        return
      updateDraft({
        ...draft,
        rows: draft.rows.filter((_, index) => index !== rowIndex),
      })
    },
    [draft, updateDraft],
  )

  const handleAddButton = useCallback(
    (rowIndex: number) => {
      const row = draft.rows[rowIndex]
      if (!row || row.buttons.length >= 5)
        return
      handleRowButtonsChange(rowIndex, [...row.buttons, createEmptyKeyboardButton()])
    },
    [draft.rows, handleRowButtonsChange],
  )

  const handleRemoveButton = useCallback(
    (rowIndex: number, buttonIndex: number) => {
      const row = draft.rows[rowIndex]
      if (!row || row.buttons.length <= 1)
        return
      handleRowButtonsChange(
        rowIndex,
        row.buttons.filter((_, index) => index !== buttonIndex),
      )
    },
    [draft.rows, handleRowButtonsChange],
  )

  const renderButtonFields = (row: KeyboardRowDraft, rowIndex: number, button: KeyboardButtonDraft, buttonIndex: number) => {
    return (
      <div
        key={`keyboard-button-${rowIndex}-${buttonIndex}`}
        className="space-y-2 rounded-md border border-divider-subtle bg-background-default-subtle p-2"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="system-2xs-medium-uppercase text-text-tertiary">
            {t(($) => $['nodes.tool.wemessengerKeyboardMarkup.buttonLabel'], {
              ns: 'workflow',
              index: buttonIndex + 1,
            })}
          </div>
          <Button
            variant="ghost"
            size="small"
            disabled={readOnly || row.buttons.length <= 1}
            onClick={() => handleRemoveButton(rowIndex, buttonIndex)}
            aria-label={t(($) => $['nodes.tool.wemessengerKeyboardMarkup.removeButton'], {
              ns: 'workflow',
            })}
          >
            <span aria-hidden className="i-ri-delete-bin-line size-3.5" />
          </Button>
        </div>

        <div className="space-y-1">
          <div className="system-2xs-medium-uppercase text-text-tertiary">
            {t(($) => $['nodes.tool.wemessengerKeyboardMarkup.buttonText'], { ns: 'workflow' })}
          </div>
          <Input
            disabled={readOnly}
            value={button.text}
            onChange={(event) => handleButtonChange(rowIndex, buttonIndex, { text: event.target.value })}
            placeholder={t(($) => $['nodes.tool.wemessengerKeyboardMarkup.buttonTextPlaceholder'], {
              ns: 'workflow',
            })}
          />
        </div>

        {draft.mode === 'reply' && (
          <div className="flex items-center justify-between gap-2">
            <div className="system-xs-regular text-text-secondary">
              {t(($) => $['nodes.tool.wemessengerKeyboardMarkup.sendOnClick'], { ns: 'workflow' })}
            </div>
            <Switch
              disabled={readOnly}
              checked={button.sendOnClick}
              onCheckedChange={(checked) =>
                handleButtonChange(rowIndex, buttonIndex, { sendOnClick: checked })}
            />
          </div>
        )}

        {draft.mode === 'inline' && (
          <>
            <div className="space-y-1">
              <div className="system-2xs-medium-uppercase text-text-tertiary">
                {t(($) => $['nodes.tool.wemessengerKeyboardMarkup.action'], { ns: 'workflow' })}
              </div>
              <Select
                disabled={readOnly}
                value={button.action}
                onValueChange={(nextAction) =>
                  handleButtonChange(rowIndex, buttonIndex, {
                    action: nextAction as InlineButtonAction,
                  })}
              >
                <SelectTrigger className="w-full">
                  <span>
                    {t(($) => $[`nodes.tool.wemessengerKeyboardMarkup.actions.${button.action}`], {
                      ns: 'workflow',
                    })}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {(['callback', 'url'] as InlineButtonAction[]).map((action) => (
                    <SelectItem key={action} value={action}>
                      <SelectItemText>
                        {t(($) => $[`nodes.tool.wemessengerKeyboardMarkup.actions.${action}`], {
                          ns: 'workflow',
                        })}
                      </SelectItemText>
                      <SelectItemIndicator />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {button.action === 'url' ? (
              <div className="space-y-1">
                <div className="system-2xs-medium-uppercase text-text-tertiary">
                  {t(($) => $['nodes.tool.wemessengerKeyboardMarkup.url'], { ns: 'workflow' })}
                </div>
                <Input
                  disabled={readOnly}
                  value={button.url}
                  onChange={(event) =>
                    handleButtonChange(rowIndex, buttonIndex, { url: event.target.value })}
                  placeholder={t(($) => $['nodes.tool.wemessengerKeyboardMarkup.urlPlaceholder'], {
                    ns: 'workflow',
                  })}
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <div className="system-2xs-medium-uppercase text-text-tertiary">
                    {t(($) => $['nodes.tool.wemessengerKeyboardMarkup.callbackData'], {
                      ns: 'workflow',
                    })}
                  </div>
                  <Input
                    disabled={readOnly}
                    value={button.callbackData}
                    onChange={(event) =>
                      handleButtonChange(rowIndex, buttonIndex, {
                        callbackData: event.target.value,
                      })}
                    placeholder={t(
                      ($) => $['nodes.tool.wemessengerKeyboardMarkup.callbackDataPlaceholder'],
                      { ns: 'workflow' },
                    )}
                  />
                </div>
                <div className="space-y-1">
                  <div className="system-2xs-medium-uppercase text-text-tertiary">
                    {t(($) => $['nodes.tool.wemessengerKeyboardMarkup.callbackId'], {
                      ns: 'workflow',
                    })}
                  </div>
                  <Input
                    disabled={readOnly}
                    value={button.callbackId}
                    onChange={(event) =>
                      handleButtonChange(rowIndex, buttonIndex, {
                        callbackId: event.target.value,
                      })}
                    placeholder={t(
                      ($) => $['nodes.tool.wemessengerKeyboardMarkup.callbackIdPlaceholder'],
                      { ns: 'workflow' },
                    )}
                  />
                </div>
              </div>
            )}
          </>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <div className="space-y-1">
        <div className="system-2xs-medium-uppercase text-text-tertiary">
          {t(($) => $['nodes.tool.wemessengerKeyboardMarkup.mode'], { ns: 'workflow' })}
        </div>
        <Select
          disabled={readOnly}
          value={draft.mode}
          onValueChange={(nextMode) => handleModeChange(nextMode as KeyboardMarkupMode)}
        >
          <SelectTrigger className="w-full">
            <span>
              {t(($) => $[`nodes.tool.wemessengerKeyboardMarkup.modes.${draft.mode}`], {
                ns: 'workflow',
              })}
            </span>
          </SelectTrigger>
          <SelectContent>
            {(['none', 'reply', 'inline'] as KeyboardMarkupMode[]).map((mode) => (
              <SelectItem key={mode} value={mode}>
                <SelectItemText>
                  {t(($) => $[`nodes.tool.wemessengerKeyboardMarkup.modes.${mode}`], {
                    ns: 'workflow',
                  })}
                </SelectItemText>
                <SelectItemIndicator />
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {draft.mode !== 'none' && (
        <>
          {draft.mode === 'reply' && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-components-panel-border bg-components-panel-bg px-2 py-2">
              <div className="system-xs-regular text-text-secondary">
                {t(($) => $['nodes.tool.wemessengerKeyboardMarkup.oneTimeKeyboard'], {
                  ns: 'workflow',
                })}
              </div>
              <Switch
                disabled={readOnly}
                checked={draft.oneTimeKeyboard}
                onCheckedChange={(checked) =>
                  updateDraft({ ...draft, oneTimeKeyboard: checked })}
              />
            </div>
          )}

          {draft.rows.map((row, rowIndex) => (
            <div
              key={`keyboard-row-${rowIndex}`}
              className="space-y-2 rounded-lg border border-components-panel-border bg-components-panel-bg p-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="system-xs-medium text-text-tertiary">
                  {t(($) => $['nodes.tool.wemessengerKeyboardMarkup.rowLabel'], {
                    ns: 'workflow',
                    index: rowIndex + 1,
                  })}
                </div>
                <Button
                  variant="ghost"
                  size="small"
                  disabled={readOnly || draft.rows.length <= 1}
                  onClick={() => handleRemoveRow(rowIndex)}
                  aria-label={t(($) => $['nodes.tool.wemessengerKeyboardMarkup.removeRow'], {
                    ns: 'workflow',
                  })}
                >
                  <span aria-hidden className="i-ri-delete-bin-line size-3.5" />
                </Button>
              </div>

              <div className="space-y-2">
                {row.buttons.map((button, buttonIndex) =>
                  renderButtonFields(row, rowIndex, button, buttonIndex),
                )}
              </div>

              <Button
                variant="secondary"
                size="small"
                disabled={readOnly || row.buttons.length >= 5}
                onClick={() => handleAddButton(rowIndex)}
                className="w-full"
              >
                <span aria-hidden className="i-ri-add-line mr-1 size-3.5" />
                {t(($) => $['nodes.tool.wemessengerKeyboardMarkup.addButton'], { ns: 'workflow' })}
              </Button>
            </div>
          ))}

          <Button
            variant="secondary"
            size="small"
            disabled={readOnly || draft.rows.length >= 10}
            onClick={handleAddRow}
            className="w-full"
          >
            <span aria-hidden className="i-ri-add-line mr-1 size-3.5" />
            {t(($) => $['nodes.tool.wemessengerKeyboardMarkup.addRow'], { ns: 'workflow' })}
          </Button>
        </>
      )}
    </div>
  )
}

export default React.memo(WemessengerKeyboardMarkupEditor)
