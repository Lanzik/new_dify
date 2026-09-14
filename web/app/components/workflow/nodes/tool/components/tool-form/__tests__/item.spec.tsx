import type { ToolVarInputs } from '../../../types'
import type { CredentialFormSchema } from '@/app/components/header/account-setting/model-provider-page/declarations'
import type { SchemaRoot } from '@/app/components/workflow/nodes/llm/types'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { FormTypeEnum } from '@/app/components/header/account-setting/model-provider-page/declarations'
import { VarType } from '../../../types'
import ToolFormItem from '../item'

type MockSchemaModalProps = {
  isShow: boolean
  onClose: () => void
  rootName: string
  schema: SchemaRoot
}

type MockFormInputItemProps = {
  readOnly: boolean
  nodeId: string
  schema: CredentialFormSchema
  value: ToolVarInputs
  onChange: (value: ToolVarInputs) => void
  inPanel?: boolean
  showManageInputField?: boolean
  onManageInputField?: () => void
  extraParams?: Record<string, unknown>
  providerType?: 'tool' | 'trigger'
}

const mockUseLanguage = vi.fn()
const mockSchemaModal = vi.fn<(props: MockSchemaModalProps) => void>()
const mockFormInputItem = vi.fn<(props: MockFormInputItemProps) => void>()

vi.mock('@/app/components/header/account-setting/model-provider-page/hooks', () => ({
  useLanguage: () => mockUseLanguage(),
}))

vi.mock(
  '@/app/components/plugins/plugin-detail-panel/tool-selector/components/schema-modal',
  () => ({
    SchemaModal: (props: MockSchemaModalProps) => {
      mockSchemaModal(props)
      return props.isShow ? (
        <div data-testid="schema-modal">
          <span>{props.rootName}</span>
          <button type="button" onClick={props.onClose}>
            close-schema
          </button>
        </div>
      ) : null
    },
  }),
)

vi.mock('@/app/components/workflow/nodes/_base/components/form-input-item', () => ({
  default: (props: MockFormInputItemProps) => {
    mockFormInputItem(props)
    return (
      <div data-testid="form-input-item" data-provider-type={props.providerType}>
        {props.schema.variable}
      </div>
    )
  },
}))

vi.mock('@/app/components/workflow/nodes/tool/components/wemessenger-local-file', () => ({
  default: ({ readOnly }: { readOnly: boolean }) => (
    <div data-testid="local-file-uploader" data-disabled={String(readOnly)} />
  ),
}))

const createSchema = (overrides: Partial<CredentialFormSchema> = {}): CredentialFormSchema => ({
  name: 'api_key',
  variable: 'api_key',
  label: {
    en_US: 'API Key',
    zh_Hans: 'API Key',
  },
  type: FormTypeEnum.textInput,
  required: true,
  tooltip: {
    en_US: 'Enter API key',
    zh_Hans: 'Enter API key',
  },
  show_on: [],
  ...overrides,
})

describe('tool/tool-form/item', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseLanguage.mockReturnValue('en_US')
  })

  // Text input fields render their descriptions inline above the input.
  it('should render text input labels and forward props to form input item', () => {
    const handleChange = vi.fn()
    const handleManageInputField = vi.fn()
    const value: ToolVarInputs = {
      api_key: {
        type: VarType.constant,
        value: 'secret',
      },
    }

    render(
      <ToolFormItem
        readOnly
        nodeId="tool-node"
        schema={createSchema()}
        value={value}
        onChange={handleChange}
        inPanel
        showManageInputField
        onManageInputField={handleManageInputField}
        extraParams={{ mode: 'panel' }}
      />,
    )

    expect(screen.getByText('API Key'))!.toBeInTheDocument()
    expect(screen.getByText('*'))!.toBeInTheDocument()
    expect(screen.getByText('Enter API key'))!.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'JSON Schema' })).not.toBeInTheDocument()
    expect(screen.getByTestId('form-input-item'))!.toHaveAttribute('data-provider-type', 'tool')
    expect(mockFormInputItem.mock.calls[0]![0]).toMatchObject({
      readOnly: true,
      nodeId: 'tool-node',
      schema: expect.objectContaining({ variable: 'api_key' }),
      value,
      onChange: handleChange,
      inPanel: true,
      showManageInputField: true,
      onManageInputField: handleManageInputField,
      extraParams: { mode: 'panel' },
      providerType: 'tool',
    })
  })

  // URL fragments inside descriptions should be rendered as external links.
  it('should render URLs in descriptions as external links', () => {
    render(
      <ToolFormItem
        readOnly={false}
        nodeId="tool-node"
        schema={createSchema({
          tooltip: {
            en_US: 'Visit https://docs.dify.ai/tools for docs',
            zh_Hans: 'Visit https://docs.dify.ai/tools for docs',
          },
        })}
        value={{}}
        onChange={vi.fn()}
      />,
    )

    const link = screen.getByRole('link', { name: 'https://docs.dify.ai/tools' })
    expect(link)!.toHaveAttribute('href', 'https://docs.dify.ai/tools')
    expect(link)!.toHaveAttribute('target', '_blank')
    expect(link)!.toHaveAttribute('rel', 'noopener noreferrer')
    expect(link.parentElement)!.toHaveTextContent('Visit https://docs.dify.ai/tools for docs')
  })

  // Non-text fields keep their descriptions inside the tooltip and support JSON schema preview.
  it('should show tooltip for non-description fields and open the schema modal', () => {
    const objectSchema = createSchema({
      name: 'tool_config',
      variable: 'tool_config',
      label: {
        en_US: 'Tool Config',
        zh_Hans: 'Tool Config',
      },
      type: FormTypeEnum.object,
      tooltip: {
        en_US: 'Select from tools',
        zh_Hans: 'Select from tools',
      },
      input_schema: {
        type: 'object',
        properties: {
          city: {
            type: 'string',
          },
        },
        additionalProperties: false,
      } as unknown as SchemaRoot,
    })

    render(
      <ToolFormItem
        readOnly={false}
        nodeId="tool-node"
        schema={objectSchema}
        value={{}}
        onChange={vi.fn()}
        providerType="trigger"
      />,
    )

    const infotipTrigger = screen.getByRole('button', { name: 'Select from tools' })
    fireEvent.click(infotipTrigger)
    expect(screen.getByText('Select from tools'))!.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'JSON Schema' }))
    const schemaModal = screen.getByTestId('schema-modal')
    expect(schemaModal)!.toBeInTheDocument()
    expect(within(schemaModal).getByText('tool_config'))!.toBeInTheDocument()
    expect(mockFormInputItem.mock.calls[0]![0].providerType).toBe('trigger')

    fireEvent.click(screen.getByRole('button', { name: 'close-schema' }))
    expect(screen.queryByTestId('schema-modal')).not.toBeInTheDocument()
  })

  it('should render the WeMessenger form field builder for send_form settings', () => {
    render(
      <ToolFormItem
        readOnly={false}
        nodeId="tool-node"
        schema={createSchema({
          name: 'form_fields',
          variable: 'form_fields',
          label: {
            en_US: 'Form fields',
            zh_Hans: 'Form fields',
          },
          type: FormTypeEnum.array,
          tooltip: {
            en_US: 'Add form fields',
            zh_Hans: 'Add form fields',
          },
        })}
        value={{}}
        onChange={vi.fn()}
        currentTool={{ name: 'send_form' } as any}
        providerHint={{ name: 'wemessenger' }}
      />,
    )

    expect(screen.queryByTestId('form-input-item')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'JSON Schema' })).not.toBeInTheDocument()
    expect(
      screen.getByPlaceholderText('workflow.nodes.tool.wemessengerFormFields.fieldIdPlaceholder'),
    ).toBeInTheDocument()
  })

  it('should render the WeMessenger local file uploader for send_picture settings', () => {
    render(
      <ToolFormItem
        readOnly={false}
        nodeId="tool-node"
        schema={createSchema({
          name: 'local_file',
          variable: 'local_file',
          label: {
            en_US: 'Local image',
            zh_Hans: 'Local image',
          },
          type: FormTypeEnum.file,
          tooltip: {
            en_US: 'Upload an image from your computer.',
            zh_Hans: 'Upload an image from your computer.',
          },
        })}
        value={{}}
        onChange={vi.fn()}
        currentTool={{ name: 'send_picture' } as any}
        providerHint={{ name: 'wemessenger' }}
      />,
    )

    expect(screen.queryByTestId('form-input-item')).not.toBeInTheDocument()
    expect(screen.getByTestId('local-file-uploader')).toBeInTheDocument()
  })

  it('should render the WeMessenger keyboard markup builder for send_message settings', () => {
    render(
      <ToolFormItem
        readOnly={false}
        nodeId="tool-node"
        schema={createSchema({
          name: 'message_markup_json',
          variable: 'message_markup_json',
          label: {
            en_US: 'Keyboard markup',
            zh_Hans: 'Keyboard markup',
          },
          type: FormTypeEnum.textInput,
          tooltip: {
            en_US: 'Optional reply or inline keyboard.',
            zh_Hans: 'Optional reply or inline keyboard.',
          },
        })}
        value={{}}
        onChange={vi.fn()}
        currentTool={{ name: 'send_message' } as any}
        providerHint={{ name: 'wemessenger' }}
      />,
    )

    expect(screen.queryByTestId('form-input-item')).not.toBeInTheDocument()
    expect(
      screen.getByText('workflow.nodes.tool.wemessengerKeyboardMarkup.mode'),
    ).toBeInTheDocument()
  })
})
