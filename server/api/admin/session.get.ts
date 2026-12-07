/**
 * Reads organizer access and request state. Only the current bootstrap owner
 * is enrolled here. A former bootstrap owner without explicit approval gets 403.
 */
export default defineEventHandler((event) => syncAdminUser(event))
