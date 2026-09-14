import type { ToolWithProvider } from '@/app/components/workflow/types'
import { VarType } from '../../../types'
import {
  applyWemessengerKeyboardMarkup,
  isWemessengerMessageMarkupParameter,
  isWemessengerSendMessageTool,
  parseWemessengerKeyboardMarkup,
  serializeKeyboardMarkupDraft,
} from '../utils'

const wemessengerProvider: ToolWithProvider = {
  id: 'wemessenger',
  name: 'wemessenger',
} as ToolWithProvider

const sendMessageTool = { name: 'send_message' }

describe('wemessenger-keyboard-markup/utils', () => {
  it('should detect WeMessenger send_message and message_markup_json', () => {
    expect(isWemessengerSendMessageTool(sendMessageTool, wemessengerProvider)).toBe(true)
    expect(
      isWemessengerMessageMarkupParameter(
        { variable: 'message_markup_json' },
        sendMessageTool,
        wemessengerProvider,
      ),
    ).toBe(true)
    expect(
      isWemessengerMessageMarkupParameter(
        { variable: 'text' },
        sendMessageTool,
        wemessengerProvider,
      ),
    ).toBe(false)
  })

  it('should serialize reply keyboard drafts to JSON string', () => {
    const json = serializeKeyboardMarkupDraft({
      mode: 'reply',
      oneTimeKeyboard: true,
      rows: [
        {
          buttons: [
            { text: 'Yes', sendOnClick: true, action: 'callback', url: '', callbackData: '', callbackId: '' },
            { text: 'No', sendOnClick: false, action: 'callback', url: '', callbackData: '', callbackId: '' },
          ],
        },
      ],
    })

    expect(JSON.parse(json)).toEqual({
      reply_keyboard_markup: {
        one_time_keyboard: true,
        rows: [
          {
            buttons: [
              { text: 'Yes', send_on_click: true },
              { text: 'No', send_on_click: false },
            ],
          },
        ],
      },
    })
  })

  it('should round-trip send_on_click false without snapping back to true', () => {
    const json = serializeKeyboardMarkupDraft({
      mode: 'reply',
      oneTimeKeyboard: true,
      rows: [
        {
          buttons: [
            {
              text: 'Maybe',
              sendOnClick: false,
              action: 'callback',
              url: '',
              callbackData: '',
              callbackId: '',
            },
          ],
        },
      ],
    })
    const draft = parseWemessengerKeyboardMarkup({
      type: VarType.constant,
      value: json,
    })
    expect(draft.rows[0]?.buttons[0]?.sendOnClick).toBe(false)
  })

  it('should serialize inline keyboard drafts to JSON string', () => {
    const json = serializeKeyboardMarkupDraft({
      mode: 'inline',
      oneTimeKeyboard: true,
      rows: [
        {
          buttons: [
            {
              text: 'Site',
              sendOnClick: true,
              action: 'url',
              url: 'https://example.com',
              callbackData: '',
              callbackId: '',
            },
            {
              text: 'OK',
              sendOnClick: true,
              action: 'callback',
              url: '',
              callbackData: 'ok',
              callbackId: '1',
            },
          ],
        },
      ],
    })

    expect(JSON.parse(json)).toEqual({
      inline_keyboard_markup: {
        rows: [
          {
            buttons: [
              { text: 'Site', url: { url: 'https://example.com' } },
              { text: 'OK', callback: { data: 'ok', id: '1' } },
            ],
          },
        ],
      },
    })
  })

  it('should parse existing markup JSON back into a draft', () => {
    const draft = parseWemessengerKeyboardMarkup({
      type: VarType.constant,
      value: JSON.stringify({
        reply_keyboard_markup: {
          one_time_keyboard: false,
          rows: [{ buttons: [{ text: 'A', send_on_click: true }] }],
        },
      }),
    })

    expect(draft.mode).toBe('reply')
    expect(draft.oneTimeKeyboard).toBe(false)
    expect(draft.rows[0]?.buttons[0]?.text).toBe('A')
  })

  it('should persist reply/inline mode even before button labels are filled', () => {
    const json = serializeKeyboardMarkupDraft({
      mode: 'reply',
      oneTimeKeyboard: true,
      rows: [
        {
          buttons: [
            {
              text: '',
              sendOnClick: true,
              action: 'callback',
              url: '',
              callbackData: '',
              callbackId: '',
            },
          ],
        },
      ],
    })

    expect(json).toContain('reply_keyboard_markup')
    const roundTrip = parseWemessengerKeyboardMarkup({
      type: VarType.constant,
      value: json,
    })
    expect(roundTrip.mode).toBe('reply')
  })
})
