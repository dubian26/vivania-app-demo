/** What the provider answered for one message (F2-06 proof, D-025). */
export interface EmailReceipt {
  accepted: boolean
  /** Provider id of an accepted message. */
  messageId: string | null
  /** Why it was not accepted. */
  error: string | null
}

export abstract class EmailService {
  abstract send(to: string, subject: string, html: string): Promise<EmailReceipt>
}
