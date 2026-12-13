/** Only deliberately authored messages may cross an API boundary. */
export class PublicError extends Error {}
export class BodyTooLargeError extends PublicError {}
export function publicErrorMessage(error:unknown,fallback:string){return error instanceof PublicError?error.message:fallback}
