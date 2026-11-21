/**
 * Type shim for the schema library the running installation ships.
 *
 * The package keeps no installed dependency on `@deepseek-ai/schemastery`: the
 * Host resolves it from the installation, and the plugin only passes the
 * returned schema object through. Its runtime shape is honest all the same —
 * the settings service reads `toJSON()` and the `.volatile()` field marker.
 */
declare module '@deepseek-ai/schemastery' {
  const z: any
  export default z
}
