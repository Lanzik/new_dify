import type { Tool } from '@/app/components/tools/types'
import type { ToolWithProvider } from '@/app/components/workflow/types'
import type { ToolFormSchema } from '@/app/components/tools/utils/to-form-schema'
import type { ToolVarInputs } from '../../types'
import { VarType } from '../../types'
import type { WemessengerFormFieldRow, WemessengerFormFieldType } from './types'

export const WEMESSENGER_FORM_FIELD_PARAM = 'form_fields'
export const WEMESSENGER_FORM_FIELD_LINES_PARAM = 'form_fields_lines'
export const WEMESSENGER_SEND_FORM_TOOL = 'send_form'

export type WemessengerProviderHint = {
  name?: string
  pluginId?: string
  pluginUniqueIdentifier?: string
}

function getWemessengerProviderIdentity(
  currentProvider?: Pick<ToolWithProvider, 'name' | 'id'>,
  providerHint?: WemessengerProviderHint,
): string {
  return [
    currentProvider?.name,
    currentProvider?.id,
    providerHint?.name,
    providerHint?.pluginId,
    providerHint?.pluginUniqueIdentifier,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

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

export function isWemessengerSendFormTool(
  currentTool?: Pick<Tool, 'name'>,
  currentProvider?: Pick<ToolWithProvider, 'name' | 'id'>,
  providerHint?: WemessengerProviderHint,
): boolean {
  if (currentTool?.name !== WEMESSENGER_SEND_FORM_TOOL)
    return false

  return getWemessengerProviderIdentity(currentProvider, providerHint).includes('wemessenger')
}

export function isWemessengerSendFormFieldsParameter(
  schema: Pick<ToolFormSchema, 'variable'>,
  currentTool?: Pick<Tool, 'name'>,
  currentProvider?: Pick<ToolWithProvider, 'name' | 'id'>,
  providerHint?: WemessengerProviderHint,
): boolean {
  return (
    schema.variable === WEMESSENGER_FORM_FIELD_PARAM
    && isWemessengerSendFormTool(currentTool, currentProvider, providerHint)
  )
}

export function filterWemessengerSendFormSchemas(
  schemas: ToolFormSchema[],
  currentTool?: Pick<Tool, 'name'>,
  currentProvider?: Pick<ToolWithProvider, 'name' | 'id'>,
  providerHint?: WemessengerProviderHint,
): ToolFormSchema[] {
  if (!isWemessengerSendFormTool(currentTool, currentProvider, providerHint))
    return schemas

  return schemas.filter((schema) => schema.variable !== WEMESSENGER_FORM_FIELD_LINES_PARAM)
}

export function createEmptyFormFieldRow(): WemessengerFormFieldRow {
  return {
    id: '',
    type: 'text',
    placeholder: '',
    options: '',
    hint: '',
    optional: false,
  }
}

export function readToolParameterConstant(input: unknown): unknown {
  if (input && typeof input === 'object' && 'value' in input)
    return (input as { value: unknown }).value

  return input
}

export function writeToolParameterConstant(
  current: unknown,
  nextValue: unknown,
): { type: VarType; value: unknown } {
  const currentType =
    current && typeof current === 'object' && 'type' in current
      ? (current as { type: VarType }).type
      : VarType.constant

  return {
    type: currentType,
    value: nextValue,
  }
}

function normalizeFieldType(value: unknown): WemessengerFormFieldType {
  const normalized = String(value || 'text').toLowerCase()
  return FIELD_TYPES.includes(normalized as WemessengerFormFieldType)
    ? (normalized as WemessengerFormFieldType)
    : 'text'
}

function normalizeRow(raw: unknown): WemessengerFormFieldRow {
  if (!raw || typeof raw !== 'object')
    return createEmptyFormFieldRow()

  const row = raw as Record<string, unknown>
  return {
    id: String(row.id || '').trim(),
    type: normalizeFieldType(row.type),
    placeholder: String(row.placeholder || '').trim(),
    options: String(row.options || '').trim(),
    hint: String(row.hint || '').trim(),
    optional: Boolean(row.optional),
  }
}

function parseLinesToRows(lines: string): WemessengerFormFieldRow[] {
  return lines
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => {
      const parts = line.split('|').map((part) => part.trim())
      return {
        id: parts[0] || '',
        type: normalizeFieldType(parts[1] || 'text'),
        placeholder: parts[2] || '',
        options: parts[3] || '',
        hint: parts[4] || '',
        optional: ['true', '1', 'yes'].includes((parts[5] || '').toLowerCase()),
      }
    })
    .filter((row) => row.id)
}

export function serializeFormFieldRows(rows: WemessengerFormFieldRow[]) {
  return rows
    .map((row) => ({
      id: row.id.trim(),
      type: row.type,
      ...(row.type === 'text' && row.placeholder ? { placeholder: row.placeholder } : {}),
      ...(row.options ? { options: row.options } : {}),
      ...(['text', 'number', 'date', 'time', 'datetime'].includes(row.type) && row.hint
        ? { hint: row.hint }
        : {}),
      ...(row.optional ? { optional: true } : {}),
    }))
    .filter((row) => row.id)
}

export function parseWemessengerFormFieldRows(
  formFieldsValue: unknown,
  fallbackLinesValue?: unknown,
): WemessengerFormFieldRow[] {
  const rawFields = readToolParameterConstant(formFieldsValue)
  if (Array.isArray(rawFields) && rawFields.length > 0) {
    const rows = rawFields.map(normalizeRow).filter((row) => row.id)
    if (rows.length > 0)
      return rows
  }

  const rawLines = readToolParameterConstant(fallbackLinesValue)
  if (typeof rawLines === 'string' && rawLines.trim()) {
    const rows = parseLinesToRows(rawLines)
    if (rows.length > 0)
      return rows
  }

  return [createEmptyFormFieldRow()]
}

export function applyWemessengerFormFieldRows(
  value: ToolVarInputs,
  rows: WemessengerFormFieldRow[],
): ToolVarInputs {
  const serialized = serializeFormFieldRows(rows)

  return {
    ...value,
    [WEMESSENGER_FORM_FIELD_PARAM]: writeToolParameterConstant(
      value[WEMESSENGER_FORM_FIELD_PARAM],
      serialized,
    ),
    ...(value[WEMESSENGER_FORM_FIELD_LINES_PARAM]
      ? {
          [WEMESSENGER_FORM_FIELD_LINES_PARAM]: writeToolParameterConstant(
            value[WEMESSENGER_FORM_FIELD_LINES_PARAM],
            '',
          ),
        }
      : {}),
  }
}
