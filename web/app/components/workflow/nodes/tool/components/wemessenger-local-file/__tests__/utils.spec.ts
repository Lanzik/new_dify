import type { Tool } from '@/app/components/tools/types'
import type { ToolWithProvider } from '@/app/components/workflow/types'
import { SupportUploadFileTypes } from '@/app/components/workflow/types'
import {
  getWemessengerLocalFileUploadConfig,
  isWemessengerLocalFileParameter,
  isWemessengerMediaTool,
  sanitizeWemessengerMediaToolInputs,
} from '../utils'

const wemessengerProvider: ToolWithProvider = {
  id: 'wemessenger',
  name: 'wemessenger',
} as ToolWithProvider

const sendPictureTool: Tool = {
  name: 'send_picture',
} as Tool

describe('wemessenger-local-file/utils', () => {
  it('should detect WeMessenger media tools and the local_file parameter', () => {
    expect(isWemessengerMediaTool(sendPictureTool, wemessengerProvider)).toBe(true)
    expect(
      isWemessengerLocalFileParameter(
        { variable: 'local_file' },
        sendPictureTool,
        wemessengerProvider,
      ),
    ).toBe(true)
    expect(isWemessengerMediaTool(sendPictureTool, { id: 'other', name: 'slack' } as ToolWithProvider)).toBe(false)
    expect(
      isWemessengerMediaTool(sendPictureTool, undefined, { name: 'wemessenger' }),
    ).toBe(true)
    expect(
      isWemessengerLocalFileParameter(
        { variable: 'file_uuid' },
        sendPictureTool,
        wemessengerProvider,
      ),
    ).toBe(false)
  })

  it('should strip invalid local_file from tool_parameters for media tools', () => {
    const sanitized = sanitizeWemessengerMediaToolInputs(
      {
        tool_name: 'send_picture',
        provider_name: 'wemessenger',
        tool_parameters: {
          to_node: { type: 'variable', value: ['trigger', 'to_node'] },
          local_file: { type: 'variable', value: 'variable' },
        },
        tool_configurations: {},
      },
      { name: 'wemessenger' },
    )

    expect(sanitized.tool_parameters).toEqual({
      to_node: { type: 'variable', value: ['trigger', 'to_node'] },
    })
    expect(sanitized.tool_configurations).toEqual({})
  })

  it('should move constant local_file from tool_parameters into tool_configurations', () => {
    const fileValue = {
      type: 'constant',
      value: {
        transfer_method: 'local_file',
        upload_file_id: 'file-1',
        type: 'image',
      },
    }
    const sanitized = sanitizeWemessengerMediaToolInputs({
      tool_name: 'send_picture',
      provider_name: 'wemessenger',
      tool_parameters: {
        local_file: fileValue,
      },
      tool_configurations: {},
    })

    expect(sanitized.tool_parameters).toEqual({})
    expect(sanitized.tool_configurations?.local_file).toEqual(fileValue)
  })
  it('should return upload config scoped to each media tool', () => {
    expect(getWemessengerLocalFileUploadConfig('send_picture')).toEqual({
      allowed_file_types: [SupportUploadFileTypes.image],
      allowed_file_extensions: expect.any(Array),
    })
    expect(getWemessengerLocalFileUploadConfig('send_audio')).toEqual({
      allowed_file_types: [SupportUploadFileTypes.audio],
      allowed_file_extensions: expect.any(Array),
    })
    expect(getWemessengerLocalFileUploadConfig('send_video')).toEqual({
      allowed_file_types: [SupportUploadFileTypes.video],
      allowed_file_extensions: expect.any(Array),
    })
    expect(getWemessengerLocalFileUploadConfig('send_file').allowed_file_types).toEqual([
      SupportUploadFileTypes.image,
      SupportUploadFileTypes.audio,
      SupportUploadFileTypes.video,
      SupportUploadFileTypes.document,
    ])
  })
})
