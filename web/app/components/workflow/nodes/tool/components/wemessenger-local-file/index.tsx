'use client'
import type { FC } from 'react'
import type { FileEntity } from '@/app/components/base/file-uploader/types'
import type { FileResponse } from '@/types/workflow'
import type { Tool } from '@/app/components/tools/types'
import * as React from 'react'
import { useCallback, useMemo } from 'react'
import { FileUploaderInAttachmentWrapper } from '@/app/components/base/file-uploader'
import { getProcessedFiles, getProcessedFilesFromResponse } from '@/app/components/base/file-uploader/utils'
import { useHooksStore } from '@/app/components/workflow/hooks-store'
import { TransferMethod } from '@/types/app'
import type { ToolVarInputs } from '../../types'
import {
  readToolParameterConstant,
  writeToolParameterConstant,
} from '../wemessenger-form-fields/utils'
import {
  getWemessengerLocalFileUploadConfig,
  WEMESSENGER_LOCAL_FILE_PARAM,
} from './utils'

type Props = Readonly<{
  readOnly: boolean
  value: ToolVarInputs
  onChange: (value: ToolVarInputs) => void
  currentTool?: Pick<Tool, 'name'>
}>

const WemessengerLocalFileUploader: FC<Props> = ({ readOnly, value, onChange, currentTool }) => {
  const fileSettings = useHooksStore((s) => s.configsMap?.fileSettings)
  const uploadConfig = useMemo(
    () => getWemessengerLocalFileUploadConfig(currentTool?.name),
    [currentTool?.name],
  )

  const fileValue = useMemo(() => {
    const raw = readToolParameterConstant(value[WEMESSENGER_LOCAL_FILE_PARAM])
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
      return []

    return getProcessedFilesFromResponse([raw as FileResponse])
  }, [value])

  const handleChange = useCallback(
    (files: FileEntity[]) => {
      const nextMapping = files.length ? getProcessedFiles(files)[0] : undefined
      onChange({
        ...value,
        [WEMESSENGER_LOCAL_FILE_PARAM]: writeToolParameterConstant(
          value[WEMESSENGER_LOCAL_FILE_PARAM],
          nextMapping,
        ),
      })
    },
    [onChange, value],
  )

  return (
    <FileUploaderInAttachmentWrapper
      value={fileValue}
      onChange={handleChange}
      isDisabled={readOnly}
      fileConfig={{
        ...uploadConfig,
        allowed_file_upload_methods: [TransferMethod.local_file],
        number_limits: 1,
        fileUploadConfig: fileSettings?.fileUploadConfig,
      }}
    />
  )
}

export default React.memo(WemessengerLocalFileUploader)
