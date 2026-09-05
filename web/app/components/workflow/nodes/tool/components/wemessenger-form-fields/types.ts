export type WemessengerFormFieldType =
  | 'text'
  | 'number'
  | 'date'
  | 'time'
  | 'datetime'
  | 'checkbox'
  | 'radio'
  | 'list'

export type WemessengerFormFieldRow = {
  id: string
  type: WemessengerFormFieldType
  placeholder: string
  options: string
  hint: string
  optional: boolean
}
