/**
 * The Destinations page, in Egyptian Arabic. Keyed by the English string the screen renders,
 * the same way the rest of the dashboard copy works (lib/dashboard-copy.ts).
 * "Google Maps link" is not here: the place editor already owns that key with other wording,
 * so the page passes its own Arabic.
 */
export const destinationsCopy: Record<string, string> = {
  'Destinations': 'وجهات الرحلات',
  'Library: Destinations': 'المكتبة: وجهات الرحلات',
  'Saved. Trip managers see it now.': 'اتحفظ. منظمي الرحلات شايفينه دلوقتي.',
  "Famous places trips go to. Trip managers pick the trip's destination from this list, and Open in Maps goes to its exact spot.":
    'الأماكن المشهورة اللي الرحلات بتروحها. منظم الرحلة بيختار مكان الرحلة من القايمة دي، وزرار افتح في جوجل ماب بيوديك على المكان بالظبط.',
  'Add destination': 'ضيف مكان',
  'New destination': 'مكان جديد',
  'Edit destination': 'عدّل المكان',
  'Delete destination': 'امسح المكان',
  'Changes are live at once.': 'أي تغيير بيظهر في ساعتها.',
  'Could not load the destinations.': 'مقدرناش نحمّل الأماكن.',
  'No destinations yet. Add the first one, such as Ras Shitan.': 'مفيش أماكن لسه. ضيف أول مكان، زي راس شيطان.',
  'Trip managers can pick': 'متاح لمنظمي الرحلات',
  'Switch off: trip managers can no longer pick it': 'اقفله: منظمي الرحلات مش هيقدروا يختاروه تاني',
  'Switch on: trip managers can pick it': 'شغّله: منظمي الرحلات يقدروا يختاروه',
  'This removes it from the list for good.': 'المكان هيتشال من القايمة نهائي.',
  'Its name in both languages and its pin on Google Maps.': 'اسمه باللغتين ومكانه على جوجل ماب.',
  'Open in Google Maps': 'افتح في جوجل ماب',
  'Enter coordinates by hand': 'اكتب الإحداثيات بإيدك',
  'Leave both empty to read them from the link.': 'سيب الاتنين فاضيين عشان نقراهم من اللينك.',
  'No city': 'من غير مدينة',
};
