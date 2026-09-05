import { describe, expect, it } from 'vitest'
import { getPluginTriggerEndpointId } from '../get-plugin-trigger-endpoint-id'

describe('getPluginTriggerEndpointId', () => {
  it('extracts id from plugin trigger URL', () => {
    expect(
      getPluginTriggerEndpointId(
        'http://localhost/triggers/plugin/45e9bd3f-e98e-4e7e-9b72-87590340ce04',
      ),
    ).toBe('45e9bd3f-e98e-4e7e-9b72-87590340ce04')
  })

  it('returns undefined for empty endpoint', () => {
    expect(getPluginTriggerEndpointId('')).toBeUndefined()
    expect(getPluginTriggerEndpointId(undefined)).toBeUndefined()
  })

  it('returns undefined for non-plugin URLs', () => {
    expect(getPluginTriggerEndpointId('https://example.com/webhook')).toBeUndefined()
  })
})
