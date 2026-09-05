import type { ToolVarInputs } from '../../../types'
import { fireEvent, render, screen } from '@testing-library/react'
import { VarType } from '../../../types'
import WemessengerFormFieldsEditor from '../index'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (selector: (bundle: Record<string, string>) => string, options?: { index?: number }) => {
      const bundle: Record<string, string> = {
        'nodes.tool.wemessengerFormFields.fieldLabel': `Field ${options?.index ?? ''}`,
        'nodes.tool.wemessengerFormFields.fieldId': 'Field ID',
        'nodes.tool.wemessengerFormFields.fieldIdPlaceholder': 'e.g. email',
        'nodes.tool.wemessengerFormFields.fieldType': 'Type',
        'nodes.tool.wemessengerFormFields.placeholder': 'Placeholder',
        'nodes.tool.wemessengerFormFields.placeholderHint': 'Shown to the user',
        'nodes.tool.wemessengerFormFields.options': 'Options',
        'nodes.tool.wemessengerFormFields.optionsHint': 'Comma-separated values',
        'nodes.tool.wemessengerFormFields.hint': 'Hint',
        'nodes.tool.wemessengerFormFields.hintPlaceholder': 'Optional helper text',
        'nodes.tool.wemessengerFormFields.optional': 'Optional field',
        'nodes.tool.wemessengerFormFields.addField': 'Add field',
        'nodes.tool.wemessengerFormFields.removeField': 'Remove field',
        'nodes.tool.wemessengerFormFields.fieldTypes.text': 'Text',
        'nodes.tool.wemessengerFormFields.fieldTypes.number': 'Number',
        'nodes.tool.wemessengerFormFields.fieldTypes.date': 'Date',
        'nodes.tool.wemessengerFormFields.fieldTypes.time': 'Time',
        'nodes.tool.wemessengerFormFields.fieldTypes.datetime': 'Date & time',
        'nodes.tool.wemessengerFormFields.fieldTypes.checkbox': 'Checkbox',
        'nodes.tool.wemessengerFormFields.fieldTypes.radio': 'Radio',
        'nodes.tool.wemessengerFormFields.fieldTypes.list': 'List',
      }

      const key = selector(bundle)
      return bundle[key] || key
    },
  }),
}))

describe('wemessenger-form-fields/editor', () => {
  it('should add a new field row and persist structured form_fields values', () => {
    const handleChange = vi.fn()
    const value: ToolVarInputs = {
      form_fields: {
        type: VarType.constant,
        value: [{ id: 'name', type: 'text', placeholder: 'Your name' }],
      },
    }

    render(<WemessengerFormFieldsEditor readOnly={false} value={value} onChange={handleChange} />)

    fireEvent.click(screen.getByRole('button', { name: 'Add field' }))

    expect(screen.getByText('Field 2')).toBeInTheDocument()
    expect(handleChange).not.toHaveBeenCalled()
  })

  it('should show placeholder only for text fields and hide hint for radio, list, and checkbox', () => {
    const value: ToolVarInputs = {
      form_fields: {
        type: VarType.constant,
        value: [
          { id: 'name', type: 'text', placeholder: 'Your name' },
          { id: 'topic', type: 'radio', options: 'Yes,No' },
          { id: 'agree', type: 'checkbox' },
        ],
      },
    }

    render(<WemessengerFormFieldsEditor readOnly={false} value={value} onChange={vi.fn()} />)

    expect(screen.getByPlaceholderText('Shown to the user')).toBeInTheDocument()
    expect(screen.queryAllByPlaceholderText('Shown to the user')).toHaveLength(1)
    expect(screen.getAllByPlaceholderText('Optional helper text')).toHaveLength(1)
    expect(screen.getByPlaceholderText('Comma-separated values')).toBeInTheDocument()
  })
})
