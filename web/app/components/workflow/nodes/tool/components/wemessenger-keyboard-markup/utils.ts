import type { Tool } from '@/app/components/tools/types'
import type { ToolWithProvider } from '@/app/components/workflow/types'
import type { ToolFormSchema } from '@/app/components/tools/utils/to-form-schema'
import type { ToolVarInputs } from '../../types'
import type {
  InlineButtonAction,
  KeyboardButtonDraft,
  KeyboardMarkupDraft,
  KeyboardMarkupMode,
  KeyboardRowDraft,
} from './types'
import {
  type WemessengerProviderHint,
  readToolParameterConstant,
  writeToolParameterConstant,
} from '../wemessenger-form-fields/utils'

export const WEMESSENGER_MESSAGE_MARKUP_PARAM = 'message_markup_json'
export const WEMESSENGER_SEND_MESSAGE_TOOL = 'send_message'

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

export function isWemessengerSendMessageTool(
  currentTool?: Pick<Tool, 'name'>,
  currentProvider?: Pick<ToolWithProvider, 'name' | 'id'>,
  providerHint?: WemessengerProviderHint,
): boolean {
  if (currentTool?.name !== WEMESSENGER_SEND_MESSAGE_TOOL)
    return false

  return getWemessengerProviderIdentity(currentProvider, providerHint).includes('wemessenger')
}

export function isWemessengerMessageMarkupParameter(
  schema: Pick<ToolFormSchema, 'variable'>,
  currentTool?: Pick<Tool, 'name'>,
  currentProvider?: Pick<ToolWithProvider, 'name' | 'id'>,
  providerHint?: WemessengerProviderHint,
): boolean {
  return (
    schema.variable === WEMESSENGER_MESSAGE_MARKUP_PARAM
    && isWemessengerSendMessageTool(currentTool, currentProvider, providerHint)
  )
}

export function createEmptyKeyboardButton(): KeyboardButtonDraft {
  return {
    text: '',
    sendOnClick: false,
    action: 'callback',
    url: '',
    callbackData: '',
    callbackId: '',
  }
}

export function createEmptyKeyboardRow(): KeyboardRowDraft {
  return {
    buttons: [createEmptyKeyboardButton()],
  }
}

export function createEmptyKeyboardMarkupDraft(): KeyboardMarkupDraft {
  return {
    mode: 'none',
    oneTimeKeyboard: true,
    rows: [createEmptyKeyboardRow()],
  }
}

function normalizeInlineAction(value: unknown): InlineButtonAction {
  return value === 'url' ? 'url' : 'callback'
}

function normalizeButton(raw: unknown): KeyboardButtonDraft {
  if (!raw || typeof raw !== 'object')
    return createEmptyKeyboardButton()

  const button = raw as Record<string, unknown>
  const urlObj = button.url
  const callbackObj = button.callback
  let action: InlineButtonAction = 'callback'
  let url = ''
  let callbackData = ''
  let callbackId = ''

  if (urlObj && typeof urlObj === 'object' && 'url' in urlObj) {
    action = 'url'
    url = String((urlObj as { url?: unknown }).url || '').trim()
  }
  else if (typeof button.url === 'string' && button.url.trim()) {
    action = 'url'
    url = button.url.trim()
  }
  else if (callbackObj && typeof callbackObj === 'object') {
    action = 'callback'
    const callback = callbackObj as { data?: unknown, id?: unknown }
    callbackData = String(callback.data || '').trim()
    callbackId = String(callback.id || '').trim()
  }

  return {
    text: String(button.text || '').trim(),
    sendOnClick: button.send_on_click === true,
    action: normalizeInlineAction(action),
    url,
    callbackData,
    callbackId,
  }
}

function normalizeRow(raw: unknown): KeyboardRowDraft {
  if (!raw || typeof raw !== 'object')
    return createEmptyKeyboardRow()

  const row = raw as Record<string, unknown>
  const buttons = Array.isArray(row.buttons) && row.buttons.length > 0
    ? row.buttons.map(normalizeButton)
    : [createEmptyKeyboardButton()]

  return { buttons }
}

function parseMarkupObject(raw: unknown): KeyboardMarkupDraft | null {
  if (!raw || typeof raw !== 'object')
    return null

  const markup = raw as Record<string, unknown>
  if (markup.reply_keyboard_markup && typeof markup.reply_keyboard_markup === 'object') {
    const reply = markup.reply_keyboard_markup as Record<string, unknown>
    const rows = Array.isArray(reply.rows) && reply.rows.length > 0
      ? reply.rows.map(normalizeRow)
      : [createEmptyKeyboardRow()]
    return {
      mode: 'reply',
      oneTimeKeyboard: reply.one_time_keyboard !== false,
      rows,
    }
  }

  if (markup.inline_keyboard_markup && typeof markup.inline_keyboard_markup === 'object') {
    const inline = markup.inline_keyboard_markup as Record<string, unknown>
    const rows = Array.isArray(inline.rows) && inline.rows.length > 0
      ? inline.rows.map(normalizeRow)
      : [createEmptyKeyboardRow()]
    return {
      mode: 'inline',
      oneTimeKeyboard: true,
      rows,
    }
  }

  return null
}

export function parseWemessengerKeyboardMarkup(value: unknown): KeyboardMarkupDraft {
  const raw = readToolParameterConstant(value)
  if (raw == null || raw === '')
    return createEmptyKeyboardMarkupDraft()

  if (typeof raw === 'object') {
    return parseMarkupObject(raw) || createEmptyKeyboardMarkupDraft()
  }

  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!trimmed)
      return createEmptyKeyboardMarkupDraft()
    try {
      return parseMarkupObject(JSON.parse(trimmed)) || createEmptyKeyboardMarkupDraft()
    }
    catch {
      return createEmptyKeyboardMarkupDraft()
    }
  }

  return createEmptyKeyboardMarkupDraft()
}

export function serializeKeyboardMarkupDraft(draft: KeyboardMarkupDraft): string {
  if (draft.mode === 'none')
    return ''

  // Always persist the chosen mode + rows, even before button labels are filled.
  // Otherwise selecting Reply/Inline with empty buttons serializes to "" and the
  // editor snaps back to "No keyboard".
  const sourceRows = draft.rows.length > 0 ? draft.rows : [createEmptyKeyboardRow()]
  const rows = sourceRows.map((row) => {
    const sourceButtons = row.buttons.length > 0 ? row.buttons : [createEmptyKeyboardButton()]
    const buttons = sourceButtons.map((button) => {
      const text = button.text.trim()

      if (draft.mode === 'reply') {
        return {
          text,
          send_on_click: button.sendOnClick,
        }
      }

      if (button.action === 'url') {
        return {
          text,
          url: { url: button.url.trim() },
        }
      }

      const data = button.callbackData.trim() || text
      const id = button.callbackId.trim() || data || text
      return {
        text,
        callback: { data, id },
      }
    })

    return { buttons }
  })

  if (draft.mode === 'reply') {
    return JSON.stringify({
      reply_keyboard_markup: {
        one_time_keyboard: draft.oneTimeKeyboard,
        rows,
      },
    })
  }

  return JSON.stringify({
    inline_keyboard_markup: {
      rows,
    },
  })
}

/** Drop incomplete buttons before the plugin/API call (empty labels). */
export function sanitizeKeyboardMarkupJsonForSend(raw: unknown): string {
  const draft = parseWemessengerKeyboardMarkup(raw)
  if (draft.mode === 'none')
    return ''

  const rows = draft.rows
    .map((row) => {
      const buttons = row.buttons
        .map((button) => {
          const text = button.text.trim()
          if (!text)
            return null

          if (draft.mode === 'reply') {
            return {
              text,
              send_on_click: button.sendOnClick,
            }
          }

          if (button.action === 'url') {
            const url = button.url.trim()
            if (!url)
              return null
            return { text, url: { url } }
          }

          const data = button.callbackData.trim() || text
          const id = button.callbackId.trim() || data
          return { text, callback: { data, id } }
        })
        .filter(Boolean)

      if (buttons.length === 0)
        return null
      return { buttons }
    })
    .filter(Boolean)

  if (rows.length === 0)
    return ''

  if (draft.mode === 'reply') {
    return JSON.stringify({
      reply_keyboard_markup: {
        one_time_keyboard: draft.oneTimeKeyboard,
        rows,
      },
    })
  }

  return JSON.stringify({
    inline_keyboard_markup: {
      rows,
    },
  })
}

export function keyboardMarkupDraftSignature(draft: KeyboardMarkupDraft): string {
  return JSON.stringify({
    mode: draft.mode,
    oneTimeKeyboard: draft.oneTimeKeyboard,
    rows: draft.rows,
  })
}

export function applyWemessengerKeyboardMarkup(
  value: ToolVarInputs,
  draft: KeyboardMarkupDraft,
): ToolVarInputs {
  return {
    ...value,
    [WEMESSENGER_MESSAGE_MARKUP_PARAM]: writeToolParameterConstant(
      value[WEMESSENGER_MESSAGE_MARKUP_PARAM],
      serializeKeyboardMarkupDraft(draft),
    ),
  }
}

export type { KeyboardMarkupMode }
