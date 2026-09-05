import type { Tool } from '@/app/components/tools/types'
import type { ToolWithProvider } from '@/app/components/workflow/types'
import { VarType } from '../../../types'
import {
  applyWemessengerFormFieldRows,
  createEmptyFormFieldRow,
  filterWemessengerSendFormSchemas,
  isWemessengerSendFormFieldsParameter,
  isWemessengerSendFormTool,
  parseWemessengerFormFieldRows,
  serializeFormFieldRows,
} from '../utils'

const wemessengerProvider: ToolWithProvider = {
  id: 'wemessenger',
  name: 'wemessenger',
} as ToolWithProvider

const sendFormTool: Tool = {
  name: 'send_form',
} as Tool

describe('wemessenger-form-fields/utils', () => {
  it('should detect the WeMessenger send_form tool and form_fields parameter', () => {
    expect(isWemessengerSendFormTool(sendFormTool, wemessengerProvider)).toBe(true)
    expect(
      isWemessengerSendFormFieldsParameter(
        { variable: 'form_fields' },
        sendFormTool,
        wemessengerProvider,
      ),
    ).toBe(true)
    expect(isWemessengerSendFormTool(sendFormTool, { id: 'other', name: 'slack' } as ToolWithProvider)).toBe(false)
    expect(
      isWemessengerSendFormTool(sendFormTool, undefined, { name: 'wemessenger' }),
    ).toBe(true)
  })

  it('should hide the legacy lines parameter from the send_form schema list', () => {
    const schemas = [
      { variable: 'form_title' },
      { variable: 'form_fields' },
      { variable: 'form_fields_lines' },
    ] as Parameters<typeof filterWemessengerSendFormSchemas>[0]

    expect(filterWemessengerSendFormSchemas(schemas, sendFormTool, wemessengerProvider)).toEqual([
      { variable: 'form_title' },
      { variable: 'form_fields' },
    ])
  })

  it('should parse structured form_fields values and migrate legacy lines', () => {
    expect(
      parseWemessengerFormFieldRows({
        type: VarType.constant,
        value: [{ id: 'name', type: 'text', placeholder: 'Your name' }],
      }),
    ).toEqual([
      {
        id: 'name',
        type: 'text',
        placeholder: 'Your name',
        options: '',
        hint: '',
        optional: false,
      },
    ])

    expect(
      parseWemessengerFormFieldRows(undefined, {
        type: VarType.constant,
        value: 'email | text | you@example.com',
      }),
    ).toEqual([
      {
        id: 'email',
        type: 'text',
        placeholder: 'you@example.com',
        options: '',
        hint: '',
        optional: false,
      },
    ])
  })

  it('should serialize rows and clear legacy lines when applying updates', () => {
    const value = {
      form_fields: { type: VarType.constant, value: [] },
      form_fields_lines: { type: VarType.constant, value: 'name | text | Your name' },
    }

    const nextValue = applyWemessengerFormFieldRows(value, [
      {
        id: 'name',
        type: 'text',
        placeholder: 'Your name',
        options: '',
        hint: '',
        optional: false,
      },
      createEmptyFormFieldRow(),
    ])

    expect(serializeFormFieldRows([
      {
        id: 'name',
        type: 'text',
        placeholder: 'Your name',
        options: '',
        hint: '',
        optional: false,
      },
      {
        id: 'topic',
        type: 'radio',
        placeholder: '',
        options: 'Yes,No',
        hint: '',
        optional: true,
      },
    ])).toEqual([
      { id: 'name', type: 'text', placeholder: 'Your name' },
      { id: 'topic', type: 'radio', options: 'Yes,No', optional: true },
    ])

    expect(
      serializeFormFieldRows([
        {
          id: 'agree',
          type: 'checkbox',
          placeholder: 'ignored',
          options: '',
          hint: 'ignored',
          optional: false,
        },
      ]),
    ).toEqual([{ id: 'agree', type: 'checkbox' }])

    expect(nextValue.form_fields).toEqual({
      type: VarType.constant,
      value: [{ id: 'name', type: 'text', placeholder: 'Your name' }],
    })
    expect(nextValue.form_fields_lines).toEqual({
      type: VarType.constant,
      value: '',
    })
  })
})
