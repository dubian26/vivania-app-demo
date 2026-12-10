import {
  type EmailReceipt,
  EmailService,
} from '@/base/contracts/email-service'
import { Injectable } from '@/base/util/injectable'

const failed = (error: string): EmailReceipt => ({
  accepted: false,
  messageId: null,
  error: error.slice(0, 300),
})

@Injectable()
export class BrevoEmailService implements EmailService {
  async send(
    to: string,
    subject: string,
    html: string,
  ): Promise<EmailReceipt> {
    // Extraemos el OTP del HTML para el log de la demo
    const otpMatch = html.match(/<b>(\d{6})<\/b>/)
    const otp = otpMatch ? otpMatch[1] : 'N/A'

    console.log('-----------------------------------------')
    console.log(`[ENVÍO EMAIL] Destinatario: ${to}`)
    console.log(`[ENVÍO EMAIL] OTP: ${otp}`)
    console.log('-----------------------------------------')

    try {
      const apiKey = process.env.BREVO_API_KEY
      const senderEmail = process.env.EMAIL_USER // Tu Gmail verificado en Brevo

      if (!apiKey || !senderEmail) {
        console.warn(
          '[WARN] BREVO_API_KEY o EMAIL_USER no configurados. ' +
            'Saltando envío real.',
        )
        return failed('El envío de correos no está configurado.')
      }

      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'accept': 'application/json',
          'api-key': apiKey,
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          sender: {
            name: 'Vivania',
            email: senderEmail
          },
          to: [{ email: to }],
          subject: subject,
          htmlContent: html
        })
      })

      if (response.ok) {
        console.log(`[SUCCESS] Email enviado vía API de Brevo a: ${to}`)
        const data = (await response.json()) as { messageId?: string }
        return { accepted: true, messageId: data.messageId ?? null, error: null }
      }
      const errorData = (await response.json()) as { message?: string }
      console.error('[ERROR] Error de Brevo API:', JSON.stringify(errorData))
      return failed(errorData.message ?? `Error ${response.status}`)
    } catch (error) {
      console.error('Error enviando email vía API:', error)
      return failed('No se pudo conectar con el servicio de correo.')
    }
  }
}
