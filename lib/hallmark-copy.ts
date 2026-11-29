/** Arabic for the Hallmark kit (components/hallmark): the words its components say — sheet close,
 *  feedback states, person card, ticket/escalation statuses, roles, mark states. Existing keys
 *  ('Close', 'Retry', 'Loading…', 'Optional', 'Choose', 'Search', 'Copied.', 'New', 'Open') are
 *  reused and not repeated here. */
export const hallmarkCopy: Record<string, string> = {
  'Something did not load. Try again.': 'لم يُحمَّل شيء. جرّب تاني.',
  'Nothing matches.': 'لا شيء يطابق.',
  'Copy failed.': 'فشل النسخ.',
  'Copy the email': 'انسخ البريد',
  'Message here': 'راسله هنا',
  'Profile of': 'ملف',
  // Ticket and escalation statuses (chip.tsx, mark.tsx).
  'Assigned': 'مُسند',
  'In progress': 'قيد التنفيذ',
  'Waiting': 'منتظر',
  'Resolved': 'تم الحل',
  'Closed': 'مغلق',
  'Needs information': 'محتاج معلومات',
  'Done': 'تم',
  'Fixed': 'اتصلح',
  "Won't fix": 'لن يُصلح',
  "Won't do": 'لن يُنفذ',
  'Cannot reproduce': 'لا يمكن إعادة إنتاجه',
  'Duplicate': 'مكرر',
  // Roles (chip.tsx RoleChip).
  'Super admin': 'مسؤول أعلى',
  'Software team lead': 'قائد فريق البرمجيات',
  'Tech team lead': 'قائد الفريق التقني',
  'Employee': 'موظف',
  // Mark states (mark.tsx).
  'Pending': 'قيد الانتظار',
  'Not applicable': 'لا ينطبق',
  'Skipped (hotfix)': 'تم تجاوزه (إصلاح سريع)',
  'Reverted': 'أُرجع كما كان',
  '{struck} of {total} gates done': '{struck} من {total} بوابات تمت',
};
