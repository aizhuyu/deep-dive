/**
 * Bundle anchor for the Deep Dive voice-control feature.
 *
 * The capability lives in the package's Client module and in the Deep Dive
 * agent preset declared by cordis.patch.yml. It deliberately adds no Host
 * service or model tool: it drives the existing Voice Input and Computer Use
 * stacks through their normal profile entries and session Remotes.
 */
export function apply() {}
