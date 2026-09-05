/**
 * Extract the plugin trigger endpoint id from a subscription callback URL.
 * Example: http://localhost/triggers/plugin/45e9bd3f-... → 45e9bd3f-...
 */
export const getPluginTriggerEndpointId = (endpoint?: string): string | undefined => {
  if (!endpoint) return undefined

  try {
    const { pathname } = new URL(endpoint)
    const match = pathname.match(/\/triggers\/plugin\/([^/]+)\/?$/)
    return match?.[1]
  } catch {
    const match = endpoint.match(/\/triggers\/plugin\/([^/?#]+)/)
    return match?.[1]
  }
}
