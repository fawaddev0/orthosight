// Saved playlists contain strings, so only translate exact known content.
const urdu = new Map<string, string>([
  ["cross-friction massage at the site of the lesion", "متاثرہ جگہ پر ریشوں کی سمت کے آڑے مساج"],
  ["neuromobilization techniques", "اعصاب کی حرکت کی مشقیں"],
  ["soft tissue mobilization to the wrist extensors or flexors", "کلائی موڑنے یا سیدھی کرنے والے پٹھوں کے نرم بافتوں کو حرکت دینا"],
  ["gentle hold-relax techniques to either the wrist extensor or the wrist flexor", "کلائی سیدھی یا موڑنے والے پٹھوں کو نرمی سے سکیڑنے اور ڈھیلا چھوڑنے کی مشقیں"],
  ["gentle hold-relax techniques to either the wrist extensor or flexor", "کلائی سیدھی یا موڑنے والے پٹھوں کو نرمی سے سکیڑنے اور ڈھیلا چھوڑنے کی مشقیں"],
  ["dribbling a weighted ball", "وزنی گیند کو زمین پر بار بار ٹپکانا"],
  ["avoid aggravating activities such as strong or repetitive gripping actions", "ایسے کاموں سے پرہیز کریں جن سے تکلیف بڑھے، جیسے کسی چیز کو زور سے یا بار بار پکڑنا۔"],
  ["use ice to help manage pain", "درد کم کرنے کے لیے برف استعمال کریں۔"],
  ["the lateral glide and the muscle contraction must be pain free", "جوڑ کو پہلو کی طرف سرکاتے اور پٹھے سکیڑتے وقت درد نہیں ہونا چاہیے۔"],
  ["perform eccentric contractions through a full, pain-free range of motion", "پٹھے کو تناؤ کے ساتھ لمبا کرنے کی مشق پوری اس حد میں کریں جس میں درد نہ ہو۔"],
  ["crossover arm stretch", "بازو کو سینے کے پار کھینچنے کی مشق"],
  ["palm-down wrist lift", "ہتھیلی نیچے رکھ کر کلائی اٹھانا"],
  ["move gently", "آہستگی سے حرکت کریں"],
]);

export function playlistCopy(text: string, ur: boolean) {
  const translated = ur && urdu.get(text.trim().toLowerCase());
  return translated
    ? { text: translated, lang: "ur", dir: "rtl" }
    : { text, lang: "en", dir: "ltr" };
}
