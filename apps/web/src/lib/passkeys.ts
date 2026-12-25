// The browser's own dialogs for security keys and passkeys (008 research R11).
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from "@simplewebauthn/browser";

export const passkeysSupported = () => browserSupportsWebAuthn();

/** `options` come from Auth through the API. The answer goes back to it unread. */
export const createPasskey = async (options: Record<string, unknown>) =>
  (await startRegistration({ optionsJSON: options as never })) as unknown as Record<string, unknown>;

export const signWithPasskey = async (options: Record<string, unknown>) =>
  (await startAuthentication({ optionsJSON: options as never })) as unknown as Record<string, unknown>;

export const PASSKEYS_UNSUPPORTED =
  "This browser cannot use security keys or passkeys. Try another browser, or another method.";

export const PASSKEY_NOT_USED = "The security key or passkey was not used. Try again.";
