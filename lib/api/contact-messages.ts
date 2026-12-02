import { adminApi } from './admin-client';

// Row 234: GET /v1/admin/contact-messages?status=…, PATCH /v1/admin/contact-messages/:id { status }.
export type ContactStatus = 'new' | 'read' | 'done';

export interface ContactMessage {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  topic: 'suggest-place' | 'wrong-info' | 'business' | 'other';
  message: string;
  lang: string;
  userId: string | null;
  status: ContactStatus;
  createdAt: string;
}

/** The first 100 of one status (the server sends oldest first, like every Inbox queue); `total` is the server's count. */
export async function loadContactMessages(status: ContactStatus) {
  const raw = await adminApi.get<{ rows?: ContactMessage[]; total?: number }>('/v1/admin/contact-messages', { status, limit: 100 });
  const rows = raw.rows ?? [];
  return { rows, total: raw.total ?? rows.length };
}

export const setContactMessageStatus = (id: string, status: ContactStatus) => adminApi.patch<ContactMessage>(`/v1/admin/contact-messages/${id}`, { status });

/** A WhatsApp chat link for a phone as people type it: digits only, an Egyptian 01… number gets its 20. */
export function whatsappLink(phone: string) {
  const digits = phone.replace(/\D/g, '');
  return `https://wa.me/${digits.startsWith('01') && digits.length === 11 ? `2${digits}` : digits}`;
}
