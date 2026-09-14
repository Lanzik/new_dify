export type KeyboardMarkupMode = 'none' | 'reply' | 'inline'

export type InlineButtonAction = 'url' | 'callback'

export type KeyboardButtonDraft = {
  text: string
  sendOnClick: boolean
  action: InlineButtonAction
  url: string
  callbackData: string
  callbackId: string
}

export type KeyboardRowDraft = {
  buttons: KeyboardButtonDraft[]
}

export type KeyboardMarkupDraft = {
  mode: KeyboardMarkupMode
  oneTimeKeyboard: boolean
  rows: KeyboardRowDraft[]
}
