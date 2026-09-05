import type { Tool } from '@/app/components/tools/types'
import type { ToolWithProvider } from '@/app/components/workflow/types'
import type { ToolFormSchema } from '@/app/components/tools/utils/to-form-schema'
import { FILE_EXTS } from '@/app/components/base/prompt-editor/constants'
import { SupportUploadFileTypes } from '@/app/components/workflow/types'
import type { WemessengerProviderHint } from '../wemessenger-form-fields/utils'

export const WEMESSENGER_LOCAL_FILE_PARAM = 'local_file'

export const WEMESSENGER_MEDIA_TOOLS = [
  'send_picture',
  'send_audio',
  'send_video',
  'send_file',
] as const

export type WemessengerMediaToolName = (typeof WEMESSENGER_MEDIA_TOOLS)[number]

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

export function isWemessengerMediaTool(
  currentTool?: Pick<Tool, 'name'>,
  currentProvider?: Pick<ToolWithProvider, 'name' | 'id'>,
  providerHint?: WemessengerProviderHint,
  toolNameHint?: string,
): boolean {
  const resolvedToolName = currentTool?.name || toolNameHint
  if (
    !resolvedToolName
    || !WEMESSENGER_MEDIA_TOOLS.includes(resolvedToolName as WemessengerMediaToolName)
  )
    return false

  return getWemessengerProviderIdentity(currentProvider, providerHint).includes('wemessenger')
}

export function isWemessengerLocalFileParameter(
  schema: Pick<ToolFormSchema, 'variable'>,
  currentTool?: Pick<Tool, 'name'>,
  currentProvider?: Pick<ToolWithProvider, 'name' | 'id'>,
  providerHint?: WemessengerProviderHint,
  toolNameHint?: string,
): boolean {
  return (
    schema.variable === WEMESSENGER_LOCAL_FILE_PARAM
    && isWemessengerMediaTool(currentTool, currentProvider, providerHint, toolNameHint)
  )
}

type ToolInputLike = {
  type?: string
  value?: unknown
}

function isValidConstantLocalFile(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

/**
 * `local_file` belongs in tool_configurations (form: form).
 * A broken copy in tool_parameters (from the old variable picker) crashes published runs.
 */
export function sanitizeWemessengerMediaToolInputs<
  T extends {
    tool_name?: string
    provider_name?: string
    plugin_id?: string
    plugin_unique_identifier?: string
    tool_parameters?: Record<string, ToolInputLike>
    tool_configurations?: Record<string, unknown>
  },
>(inputs: T, providerHint?: WemessengerProviderHint): T {
  if (
    !isWemessengerMediaTool(
      inputs.tool_name ? { name: inputs.tool_name } : undefined,
      undefined,
      {
        name: inputs.provider_name,
        pluginId: inputs.plugin_id,
        pluginUniqueIdentifier: inputs.plugin_unique_identifier,
        ...providerHint,
      },
      inputs.tool_name,
    )
  )
    return inputs

  const localFileInput = inputs.tool_parameters?.[WEMESSENGER_LOCAL_FILE_PARAM]
  if (!localFileInput)
    return inputs

  const { [WEMESSENGER_LOCAL_FILE_PARAM]: _removed, ...restParameters } = inputs.tool_parameters || {}
  const nextConfigurations = { ...(inputs.tool_configurations || {}) }

  if (
    localFileInput.type === 'constant'
    && isValidConstantLocalFile(localFileInput.value)
    && !nextConfigurations[WEMESSENGER_LOCAL_FILE_PARAM]
  ) {
    nextConfigurations[WEMESSENGER_LOCAL_FILE_PARAM] = localFileInput
  }

  return {
    ...inputs,
    tool_parameters: restParameters,
    tool_configurations: nextConfigurations,
  }
}

export function getWemessengerLocalFileUploadConfig(toolName?: string) {
  switch (toolName) {
    case 'send_picture':
      return {
        allowed_file_types: [SupportUploadFileTypes.image],
        allowed_file_extensions: FILE_EXTS[SupportUploadFileTypes.image] ?? [],
      }
    case 'send_audio':
      return {
        allowed_file_types: [SupportUploadFileTypes.audio],
        allowed_file_extensions: FILE_EXTS[SupportUploadFileTypes.audio] ?? [],
      }
    case 'send_video':
      return {
        allowed_file_types: [SupportUploadFileTypes.video],
        allowed_file_extensions: FILE_EXTS[SupportUploadFileTypes.video] ?? [],
      }
    default:
      return {
        allowed_file_types: [
          SupportUploadFileTypes.image,
          SupportUploadFileTypes.audio,
          SupportUploadFileTypes.video,
          SupportUploadFileTypes.document,
        ],
        allowed_file_extensions: [
          ...(FILE_EXTS[SupportUploadFileTypes.image] ?? []),
          ...(FILE_EXTS[SupportUploadFileTypes.audio] ?? []),
          ...(FILE_EXTS[SupportUploadFileTypes.video] ?? []),
          ...(FILE_EXTS[SupportUploadFileTypes.document] ?? []),
        ],
      }
  }
}
