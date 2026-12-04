import { Booking, UserProfile } from '../types';

export interface EmailDeliveryResult {
  ok: boolean;
  emailId?: string;
  to?: string;
  subject?: string;
  previewUrl?: string;
  externalPreviewUrl?: string | null;
  deliveryMode?: 'smtp' | 'ethereal_smtp' | 'app_default_mailer';
  error?: string;
}

export const emailService = {
  /**
   * Sends the default ChargeSpot Welcome Email to every newly registered user.
   */
  async sendWelcomeEmail(user: Pick<UserProfile, 'uid' | 'email' | 'displayName'>): Promise<EmailDeliveryResult> {
    if (!user.email || !user.email.includes('@')) {
      return { ok: false, error: 'Invalid user email address.' };
    }

    try {
      const response = await fetch('/api/email/welcome', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
        }),
      });

      const data = (await response.json()) as EmailDeliveryResult;
      if (!response.ok || data.error) {
        return {
          ok: false,
          error: data.error || `Welcome email request failed (${response.status})`,
        };
      }
      return data;
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to send welcome email.',
      };
    }
  },

  /**
   * Sends a copy of the confirmed Booking & digital QR Code Check-In Pass to the user's email address.
   */
  async sendBookingQrEmail(booking: Booking): Promise<EmailDeliveryResult> {
    if (!booking.userEmail || !booking.userEmail.includes('@')) {
      return { ok: false, error: 'Invalid booking recipient email.' };
    }

    try {
      const response = await fetch('/api/email/booking-qr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ booking }),
      });

      const data = (await response.json()) as EmailDeliveryResult;
      if (!response.ok || data.error) {
        return {
          ok: false,
          error: data.error || `Booking QR email request failed (${response.status})`,
        };
      }
      return data;
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to send booking QR email.',
      };
    }
  },
};
