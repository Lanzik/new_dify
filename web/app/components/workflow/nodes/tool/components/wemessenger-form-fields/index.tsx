'use client'
import type { FC } from 'react'
import type { ToolVarInputs } from '../../types'
import type { WemessengerFormFieldRow, WemessengerFormFieldType } from './types'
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
  WEMESSENGER_FORM_FIELD_LINES_PARAM,
  WEMESSENGER_FORM_FIELD_PARAM,
  applyWemessengerFormFieldRows,
  createEmptyFormFieldRow,
  parseWemessengerFormFieldRows,
  serializeFormFieldRows,
} from './utils'

const FIELD_TYPES: WemessengerFormFieldType[] = [
  'text',
  'number',
  'date',
  'time',
  'datetime',
  'checkbox',
  'radio',
  'list',
]

const OPTION_FIELD_TYPES = new Set<WemessengerFormFieldType>(['radio', 'list'])
const PLACEHOLDER_FIELD_TYPES = new Set<WemessengerFormFieldType>(['text'])
const HINT_FIELD_TYPES = new Set<WemessengerFormFieldType>([
  'text',
  'number',
  'date',
  'time',
  'datetime',
])

type Props = Readonly<{
  readOnly: boolean
  value: ToolVarInputs
  onChange: (value: ToolVarInputs) => void
}>

const WemessengerFormFieldsEditor: FC<Props> = ({ readOnly, value, onChange }) => {
  const { t } = useTranslation()
  const externalRows = useMemo(
    () =>
      parseWemessengerFormFieldRows(
        value[WEMESSENGER_FORM_FIELD_PARAM],
        value[WEMESSENGER_FORM_FIELD_LINES_PARAM],
      ),
    [value],
  )
  const [rows, setRows] = useState(externalRows)
  const externalSignature = useMemo(
    () => JSON.stringify(serializeFormFieldRows(externalRows)),
    [externalRows],
  )

  useEffect(() => {
    setRows((currentRows) => {
      const currentSignature = JSON.stringify(serializeFormFieldRows(currentRows))
      if (currentSignature !== externalSignature)
        return externalRows

      return currentRows
    })
  }, [externalRows, externalSignature])

  const updateRows = useCallback(
    (nextRows: WemessengerFormFieldRow[]) => {
      setRows(nextRows)
      const nextValue = applyWemessengerFormFieldRows(value, nextRows)
      const currentSignature = JSON.stringify(serializeFormFieldRows(externalRows))
      const nextSignature = JSON.stringify(serializeFormFieldRows(nextRows))
      if (currentSignature !== nextSignature)
        onChange(nextValue)
    },
    [externalRows, onChange, value],
  )

  const handleRowChange = useCallback(
    (index: number, patch: Partial<WemessengerFormFieldRow>) => {
      updateRows(
        rows.map((row, rowIndex) => {
          if (rowIndex !== index)
            return row

          const nextRow = { ...row, ...patch }
          if (patch.type && !PLACEHOLDER_FIELD_TYPES.has(patch.type))
            nextRow.placeholder = ''

          if (patch.type && !HINT_FIELD_TYPES.has(patch.type))
            nextRow.hint = ''

          return nextRow
        }),
      )
    },
    [rows, updateRows],
  )

  const handleAddField = useCallback(() => {
    updateRows([...rows, createEmptyFormFieldRow()])
  }, [rows, updateRows])

  const handleRemoveField = useCallback(
    (index: number) => {
      if (rows.length <= 1)
        return

      updateRows(rows.filter((_, rowIndex) => rowIndex !== index))
    },
    [rows, updateRows],
  )

  return (
    <div className="space-y-2">
      {rows.map((row, index) => {
        const showOptions = OPTION_FIELD_TYPES.has(row.type)
        const showPlaceholder = PLACEHOLDER_FIELD_TYPES.has(row.type)
        const showHint = HINT_FIELD_TYPES.has(row.type)

        return (
          <div
            key={`wemessenger-form-field-${index}`}
            className="space-y-2 rounded-lg border border-components-panel-border bg-components-panel-bg p-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="system-xs-medium text-text-tertiary">
                {t(($) => $['nodes.tool.wemessengerFormFields.fieldLabel'], {
                  ns: 'workflow',
                  index: index + 1,
                })}
              </div>
              <Button
                variant="ghost"
                size="small"
                disabled={readOnly || rows.length <= 1}
                onClick={() => handleRemoveField(index)}
                aria-label={t(($) => $['nodes.tool.wemessengerFormFields.removeField'], {
                  ns: 'workflow',
                })}
              >
                <span aria-hidden className="i-ri-delete-bin-line size-3.5" />
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <div className="system-2xs-medium-uppercase text-text-tertiary">
                  {t(($) => $['nodes.tool.wemessengerFormFields.fieldId'], { ns: 'workflow' })}
                </div>
                <Input
                  disabled={readOnly}
                  value={row.id}
                  onChange={(event) => handleRowChange(index, { id: event.target.value })}
                  placeholder={t(($) => $['nodes.tool.wemessengerFormFields.fieldIdPlaceholder'], {
                    ns: 'workflow',
                  })}
                />
              </div>

              <div className="space-y-1">
                <div className="system-2xs-medium-uppercase text-text-tertiary">
                  {t(($) => $['nodes.tool.wemessengerFormFields.fieldType'], { ns: 'workflow' })}
                </div>
                <Select
                  disabled={readOnly}
                  value={row.type}
                  onValueChange={(nextType) =>
                    handleRowChange(index, { type: nextType as WemessengerFormFieldType })}
                >
                  <SelectTrigger className="w-full">
                    <span>
                      {t(($) => $[`nodes.tool.wemessengerFormFields.fieldTypes.${row.type}`], {
                        ns: 'workflow',
                      })}
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    {FIELD_TYPES.map((fieldType) => (
                      <SelectItem key={fieldType} value={fieldType}>
                        <SelectItemText>
                          {t(($) => $[`nodes.tool.wemessengerFormFields.fieldTypes.${fieldType}`], {
                            ns: 'workflow',
                          })}
                        </SelectItemText>
                        <SelectItemIndicator />
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {showPlaceholder && (
              <div className="space-y-1">
                <div className="system-2xs-medium-uppercase text-text-tertiary">
                  {t(($) => $['nodes.tool.wemessengerFormFields.placeholder'], { ns: 'workflow' })}
                </div>
                <Input
                  disabled={readOnly}
                  value={row.placeholder}
                  onChange={(event) => handleRowChange(index, { placeholder: event.target.value })}
                  placeholder={t(($) => $['nodes.tool.wemessengerFormFields.placeholderHint'], {
                    ns: 'workflow',
                  })}
                />
              </div>
            )}

            {showOptions && (
              <div className="space-y-1">
                <div className="system-2xs-medium-uppercase text-text-tertiary">
                  {t(($) => $['nodes.tool.wemessengerFormFields.options'], { ns: 'workflow' })}
                </div>
                <Input
                  disabled={readOnly}
                  value={row.options}
                  onChange={(event) => handleRowChange(index, { options: event.target.value })}
                  placeholder={t(($) => $['nodes.tool.wemessengerFormFields.optionsHint'], {
                    ns: 'workflow',
                  })}
                />
              </div>
            )}

            {showHint && (
              <div className="space-y-1">
                <div className="system-2xs-medium-uppercase text-text-tertiary">
                  {t(($) => $['nodes.tool.wemessengerFormFields.hint'], { ns: 'workflow' })}
                </div>
                <Input
                  disabled={readOnly}
                  value={row.hint}
                  onChange={(event) => handleRowChange(index, { hint: event.target.value })}
                  placeholder={t(($) => $['nodes.tool.wemessengerFormFields.hintPlaceholder'], {
                    ns: 'workflow',
                  })}
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <div className="system-xs-regular text-text-secondary">
                {t(($) => $['nodes.tool.wemessengerFormFields.optional'], { ns: 'workflow' })}
              </div>
              <Switch
                disabled={readOnly}
                checked={row.optional}
                onCheckedChange={(checked) => handleRowChange(index, { optional: checked })}
              />
            </div>
          </div>
        )
      })}

      <Button
        variant="secondary"
        size="small"
        disabled={readOnly}
        onClick={handleAddField}
        className="w-full"
      >
        <span aria-hidden className="i-ri-add-line mr-1 size-3.5" />
        {t(($) => $['nodes.tool.wemessengerFormFields.addField'], { ns: 'workflow' })}
      </Button>
    </div>
  )
}

export default React.memo(WemessengerFormFieldsEditor)
