import type { Node } from "../../api/contracts";

export type ShoulderLocale = "en" | "ur";

type FieldCopy = {
  label?: string;
  options?: Record<string, string>;
};

type NodeCopy = {
  title?: string;
  patientTitle?: string;
  patientText?: string;
  questionText?: string;
  primaryDiagnosis?: string;
  hotspots?: Record<string, string>;
  options?: Record<string, string>;
  fields?: Record<string, FieldCopy>;
  redFlags?: Record<string, string>;
  nextSteps?: Record<string, string>;
};

const urduCopy: Record<string, NodeCopy> = {
  "0110": {
    title: "کندھے کے درد کی جگہ بتائیں",
    patientText: "اپنے کندھے پر وہ جگہ چنیں جہاں سب سے زیادہ تکلیف ہے۔",
    hotspots: {
      outer_arm: "کندھے کا بیرونی حصہ یا بازو کا اوپری حصہ",
      front_shoulder: "کندھے کا اگلا حصہ",
      top_shoulder: "کندھے کی ہڈی کے عین اوپر",
      back_shoulder: "کندھے کا پچھلا حصہ",
      deep_all_around: "کندھے کے اندر گہرا درد یا ہر طرف اکڑاؤ",
      neck_to_arm: "درد گردن سے شروع ہو کر بازو تک جاتا ہے",
    },
  },
  "0200_shoulder": {
    title: "آپ کے کندھے کی علامات",
    patientText: "بتائیں کندھا کیسا محسوس ہوتا ہے، درد کب شروع ہوا، اور آپ کی عمر کیا ہے۔",
    fields: {
      mainFeeling: { label: "آپ کے کندھے میں زیادہ تر کیا مسئلہ ہے؟", options: {
        stiff: "کندھا اکڑا ہوا ہے؛ بازو اٹھانا یا گھمانا مشکل ہے",
        loose_or_slipping: "کندھا ڈھیلا لگتا ہے، کھسکتا ہے، ٹکراتا ہے یا ساتھ نہیں دیتا",
        top_bone_ache: "کندھے کی اوپر والی ہڈی کے ابھار پر تیز درد یا چھونے سے تکلیف",
        deep_ache: "کندھے کے اندر گہرا درد، تھکن یا عام درد",
      } },
      onsetType: { label: "کندھے کا درد کیسے شروع ہوا؟", options: {
        gradual: "آہستہ آہستہ شروع ہوا؛ کوئی خاص چوٹ یاد نہیں",
        repetitive: "بار بار دھکا دینے، وزن اٹھانے یا کھیلنے سے بڑھا",
        sudden_trauma: "گرنے، حادثے، سیدھی چوٹ یا کندھا اپنی جگہ سے نکلنے کے بعد شروع ہوا",
      } },
      ageGroup: { label: "آپ کی عمر کس حد میں ہے؟", options: { under_40: "40 سال سے کم", "40_to_65": "40 سے 65 سال", over_65: "65 سال سے زیادہ" } },
      duration: { label: "کندھے کا درد کب سے ہے؟", options: { under_4w: "4 ہفتوں سے کم", "1_to_3m": "1 سے 3 ماہ", "3_to_9m": "3 ماہ سے زیادہ، 9 ماہ تک", over_9m: "9 ماہ سے زیادہ" } },
      affectedSide: { label: "کون سا کندھا درد کرتا ہے؟", options: { right: "دایاں", left: "بایاں", both: "دونوں کندھے" } },
      nightPain: { label: "کیا درد سے رات کو آنکھ کھلتی ہے یا اسی طرف سونا مشکل ہوتا ہے؟", options: { yes: "ہاں", no: "نہیں" } },
      healthHistory: { label: "کیا ان میں سے کوئی بات آپ پر لاگو ہوتی ہے؟ سب لاگو باتیں چنیں۔", options: {
        diabetes: "ذیابیطس یا شوگر کی ابتدائی حالت",
        thyroid: "تھائیرائڈ کا مسئلہ",
        high_cholesterol: "کولیسٹرول یا خون میں چکنائی زیادہ ہونا",
        prior_frozen_other_arm: "دوسرے بازو میں پہلے کندھا اکڑ چکا ہے",
        prior_dislocation: "پہلے کندھا اپنی جگہ سے نکلا تھا، چاہے خود واپس آ گیا ہو",
        prior_surgery: "اس کندھے کی پہلے سرجری ہوئی ہے",
        hypermobility: "جوڑ بہت زیادہ مڑ جاتے ہیں یا دوہری لچک ہے",
        heavy_pushing_or_overhead: "اکثر بھاری دھکا لگاتے ہیں یا سر سے اوپر کام/کھیل کرتے ہیں",
        none: "ان میں سے کوئی نہیں",
      } },
    },
  },
  "0800": { patientTitle: "کندھے کی حفاظتی جانچ کے لیے تیار ہیں", primaryDiagnosis: "تفصیلات بتانے کا شکریہ۔ کوئی سادہ حرکت کرنے سے پہلے ہم چند سوال پوچھیں گے تاکہ دیکھیں کہ خود سے حرکت کرنا محفوظ ہے یا نہیں۔" },
  "100": {
    title: "فوری حفاظتی جانچ",
    patientText: "حرکتیں کرنے سے پہلے، جو باتیں آپ پر لاگو ہوتی ہیں وہ سب چنیں۔ اگر کوئی لاگو نہیں ہوتی تو کچھ نہ چنیں۔",
    redFlags: {
      rf_infection: "بخار، کپکپی، بغیر وجہ وزن کم ہونا، یا کندھا گرم، سرخ، سوجا ہوا یا اس سے رطوبت نکلنا۔",
      rf_vascular_cardiac: "سینے میں دباؤ، سانس پھولنا، جبڑے میں درد، متلی، بغل کی سوجن بڑھنا، یا بازو ٹھنڈا، پیلا یا نیلا پڑنا۔",
      rf_trauma_locked: "حال ہی میں گرنا، حادثہ، دورہ یا بجلی کا جھٹکا، اور اس کے بعد کندھے پر نیا ابھار/بدشکلی، کندھا باہر کی طرف نہ گھومنا، یا اچانک بازو کندھے سے اوپر نہ اٹھ پانا۔",
      rf_neuro_emergency: "چلنے یا توازن میں مشکل، پیشاب یا پاخانے میں تبدیلی، یا پورے بازو/ہاتھ میں پھیلتی بے حسی یا کمزوری۔",
      rf_systemic_postop: "ایسا شدید درد جو لیٹنے سے بھی کم نہ ہو، 50 سال یا زیادہ عمر میں دونوں کندھوں اور کولہوں کا اچانک اکڑنا، یا کندھے کی پرانی سرجری کے بعد حرکت بہت کم ہو جانا۔",
    },
  },
  "150": { title: "درد کہاں سے شروع ہوتا ہے؟", questionText: "کیا درد گردن سے شروع ہو کر بازو تک جاتا ہے؟", options: { "1": "گردن سے شروع ہو کر بازو میں جاتا ہے", "2": "کندھے یا بازو کے اوپری حصے میں رہتا ہے" } },
  "200": {
    title: "گردن اور بازو کی جانچ",
    questionText: "ذرا اوپر دیکھیں اور سر کو درد والے کندھے کی طرف جھکائیں۔ پھر درد والے ہاتھ کو سر پر رکھنے کی کوشش کریں۔ کون سا جواب درست ہے؟",
    options: {
      "1": "گردن جھکانے سے کہنی سے نیچے تیز/جلتا درد یا سنسناہٹ جاتی ہے، یا ہاتھ سر پر رکھنے سے درد کم ہوتا ہے",
      "2": "گردن اور کندھے میں تقریباً برابر درد ہے",
      "3": "ان میں سے کوئی نہیں؛ درد کندھے یا بازو کے اوپری حصے میں رہتا ہے",
    },
  },
  "300": { patientTitle: "درد میں گردن کا بھی حصہ ہو سکتا ہے" },
  "310": { patientTitle: "ڈاکٹر سے جلد وقت لیں" },
  "400": { patientTitle: "کندھے کی جانچ جاری رکھیں", primaryDiagnosis: "اب آپ کے جوابوں سے کندھے کی باقی جانچ میں مدد ملے گی۔" },
  "999": { patientTitle: "آج ہی طبی مدد لیں" },
  "2000": { title: "کندھے کی جانچ کا راستہ چنیں" },
  "2800": { title: "کندھے کے اوپر والے حصے کی جانچ", primaryDiagnosis: "کندھے کی جانچ جاری رکھیں۔" },
  "2801": { title: "کندھے کے ڈھیلے پن کی جانچ", primaryDiagnosis: "کندھے کی جانچ جاری رکھیں۔" },
  "2802": { title: "اکڑے یا گہرے درد والے کندھے کی جانچ", primaryDiagnosis: "کندھے کی جانچ جاری رکھیں۔" },
  "3000": { title: "بازو اوپر اٹھانے کی جانچ", questionText: "آپ بازو کتنا اوپر اٹھا سکتے ہیں؟", patientText: "1. درد والا بازو خود آگے اور سر سے اوپر اٹھائیں۔ 2. اب اچھے ہاتھ سے اسے اوپر اٹھانے میں مدد کریں (یا انگلیاں دیوار پر چڑھائیں) اور درد والے کندھے کو ڈھیلا رکھیں۔", options: { "1": "دونوں طریقوں میں بازو سر سے اوپر جانے سے پہلے رک جاتا ہے اور اکڑا یا رکا ہوا لگتا ہے", "2": "اچھے بازو کی مدد سے میرا بازو خود سے کافی زیادہ اوپر اٹھ جاتا ہے", "3": "میں اپنا بازو خود سر سے اوپر اٹھا سکتا/سکتی ہوں" } },
  "3010": { title: "درد کی جگہ دیکھیں" },
  "3100": { title: "بازو باہر گھمانے کی جانچ", questionText: "درد والا بازو باہر کی طرف کتنا گھومتا ہے؟", patientText: "1. دونوں کہنیاں اپنے پہلو سے لگا کر رکھیں اور جھاڑو کا دستہ یا چھڑی پکڑیں۔ 2. اچھے ہاتھ سے درد والے بازو کو آہستہ باہر کی طرف دھکیلیں۔ دوسرے بازو سے موازنہ کریں۔", options: { "1": "دوسرے بازو کے مقابلے میں واضح طور پر کم گھومتا ہے", "2": "دوسرے بازو جتنا تقریباً گھومتا ہے" } },
  "3110": { title: "کندھے کی پچھلی حالت دیکھیں" },
  "3150": { title: "ہاتھ کمر کے پیچھے اور جوڑ کا احساس", patientText: "درد والا ہاتھ کمر کے پیچھے لے جائیں، جیسے قمیص اندر کر رہے ہوں، اور دوسرے ہاتھ سے موازنہ کریں۔", fields: { handBehindBack: { label: "ہاتھ کتنی اونچائی تک جاتا ہے؟", options: { limited: "دوسرے ہاتھ سے کافی کم جاتا ہے یا اکڑن اور درد ہوتا ہے", similar: "تقریباً دوسرے ہاتھ جتنا اوپر جاتا ہے" } }, jointFeel: { label: "کندھا جہاں رکنے لگتا ہے یا حرکت کرتا ہے، وہاں کیسا لگتا ہے؟", options: { grinding: "زور سے رگڑ، چرچراہٹ یا ہڈی کی طرح سخت رکاوٹ", smooth: "بغیر رگڑ کے اکڑن یا اندر گہرا درد" } } } },
  "3200": { title: "جوڑ کا احساس دیکھیں" },
  "3210": { title: "کندھے سے جڑی صحت کی باتیں دیکھیں" },
  "3500": { title: "بازو سینے پر لائیں اور کندھے کا ابھار دبائیں", questionText: "کیا اس سے کندھے کے اوپر درد ہوتا ہے؟", patientText: "بازو آہستہ سے سینے کے پار لائیں۔ کندھے کے اوپر ہڈی کے ابھار پر ایک انگلی سے دبائیں۔", options: { "1": "ہاں، کندھے کے اوپر ہڈی کے ابھار پر درد ہوتا ہے", "2": "نہیں، اوپر والے ابھار پر درد نہیں ہوتا" } },
  "3510": { title: "بازو باہر گھمانے کی مختصر جانچ", questionText: "کندھا باہر کی طرف کیسا گھومتا ہے؟", patientText: "کہنی اپنے پہلو سے لگا کر رکھیں۔ جھاڑو کا دستہ یا چھڑی پکڑیں اور اچھے ہاتھ سے درد والے بازو کو آہستہ باہر کی طرف کریں۔", options: { "1": "بغیر رکے آسانی سے باہر گھومتا ہے", "2": "باہر گھماتے وقت اکڑتا یا رک جاتا ہے" } },
  "3520": { title: "درد کے آغاز اور سرگرمی دیکھیں" },
  "3700": { title: "کندھے کے ڈھیلے پن یا درد والی حرکت", questionText: "کون سی حرکت سے کندھے میں درد، ٹک ٹک، جلد تھکن یا کھسکنے کا ڈر ہوتا ہے؟", patientText: "اب تک کی گئی حرکتوں کے بارے میں سوچیں۔ کندھے کو تکلیف والی حالت میں زبردستی نہ لے جائیں۔", options: { "1": "بازو اوپر اور پیچھے لے جانا (جیسے گیند پھینکنا، پچھلی سیٹ تک ہاتھ پہنچانا یا ہائی فائیو)", "2": "آگے دھکا دینا (پش اپ، بینچ پریس، بھاری دروازہ) یا بازو سینے کے پار لانا (سیٹ بیلٹ، قمیص اتارنا)", "3": "دونوں حرکتوں میں، یا کئی حالتوں میں کندھا ڈھیلا لگتا ہے", "4": "ان میں سے کوئی نہیں؛ زیادہ تر اکڑن محسوس ہوتی ہے" } },
  "3710": { title: "کندھے کے ڈھیلے پن کی پچھلی تاریخ دیکھیں" },
  "3910": { patientTitle: "کندھا اکڑا ہوا ہو سکتا ہے", primaryDiagnosis: "آپ کا کندھا خود اور مدد سے بازو اٹھاتے وقت اکڑا محسوس ہوتا ہے۔ یہ کیفیت فریزَن شولڈر میں ہو سکتی ہے۔ ڈاکٹر یا فزیوتھراپسٹ جانچ کر سکتا ہے۔" },
  "3950": { patientTitle: "فزیوتھراپسٹ سے معائنہ کروائیں" },
  "3955": { patientTitle: "بالمشافہ معائنہ کروائیں", primaryDiagnosis: "چوٹ کے بعد کندھے کے ابھار پر درد کی ڈاکٹر یا فزیوتھراپسٹ سے جانچ ضروری ہے۔ جلد بالمشافہ وقت لیں۔" },
  "3960": { patientTitle: "کندھے کے اوپر والے چھوٹے جوڑ میں گھساؤ ہو سکتا ہے", primaryDiagnosis: "کندھے کے اوپر ہڈی کے ابھار پر آہستہ آہستہ ہونے والا درد، جو بازو سینے کے پار لانے یا دھکا دینے سے بڑھے، کالر بون اور کندھے کے چھوٹے جوڑ میں گھساؤ یا جلن کی علامت ہو سکتا ہے۔ اگر یہ درد اچانک چوٹ یا گرنے کے فوراً بعد شروع ہوا تو چوٹ کی جانچ کے لیے بالمشافہ معائنہ کروائیں۔" },
  "3961": { patientTitle: "بار بار دھکا دینے کے بعد کندھے کے اوپر درد", primaryDiagnosis: "ہڈی کے ابھار پر درد بار بار بھاری دھکا دینے یا سر سے اوپر کام کرنے سے ہو سکتا ہے۔ ڈاکٹر یا فزیوتھراپسٹ وجہ دیکھ سکتا ہے۔" },
  "3982": { patientTitle: "کندھے کا پچھلا حصہ ڈھیلا ہو سکتا ہے" },
  "3984": { patientTitle: "کندھے کا اگلا حصہ ڈھیلا ہو سکتا ہے", primaryDiagnosis: "بازو اوپر اور پیچھے لے جاتے وقت کندھے کے آگے کی طرف کھسکنے کا احساس، کندھے کے اگلے حصے کے کم مستحکم ہونے کی علامت ہو سکتا ہے۔" },
  "3990": { patientTitle: "کندھے کے جوڑ میں گھساؤ ہو سکتا ہے", primaryDiagnosis: "کندھے کے اندر گہرا درد اور اکڑن کی کئی وجوہات ہو سکتی ہیں۔ ڈاکٹر یا فزیوتھراپسٹ دیکھ سکتا ہے کہ جوڑ میں گھساؤ اس درد کی وجہ تو نہیں۔" },
  "4006": { title: "اگلا قدم چنیں" },
  "4100": { title: "درد، روزمرہ حرکت اور بہتری", fields: { irritabilityLevel: { label: "درد اور روزمرہ کاموں میں کون سی بات آپ پر زیادہ لاگو ہوتی ہے؟", options: { low: "ہلکا درد (0 سے 3/10)، زیادہ تر کھنچاؤ کے آخر میں۔ روزمرہ کام ہو جاتے ہیں۔", moderate: "درمیانہ درد (4 سے 6/10)، کبھی نیند کھلتی ہے اور کپڑے پہننے یا ہاتھ بڑھانے میں مشکل ہوتی ہے۔", high: "تیز درد (7 سے 10/10)، اکثر راتوں میں نیند خراب ہوتی ہے اور بازو اکڑنے سے پہلے ہی درد کرتا ہے۔", severe_unable: "بہت شدید درد ہے یا کپڑے پہننے جیسے بنیادی کام نہیں ہو پاتے۔" } }, pacingTrack: { label: "کندھے کو آہستہ حرکت دینے میں کتنا ڈر لگتا ہے؟", options: { calm_first: "بہت ڈر یا فکر ہے کہ کہیں مسئلہ بڑھ نہ جائے", standard: "آہستہ حرکت آزمانے میں اطمینان ہے" } }, escalation: { label: "کیا آپ نے 3 ماہ یا اس سے زیادہ باقاعدہ کندھے کی ورزش کی ہے، مگر آرام نہیں آیا؟", options: { yes: "ہاں", no: "نہیں" } } } },
  "4500": { title: "درد، روزمرہ حرکت اور بہتری", fields: { irritabilityLevel: { label: "درد اور روزمرہ کاموں میں کون سی بات آپ پر زیادہ لاگو ہوتی ہے؟", options: { low: "ہلکا درد (0 سے 3/10)، زیادہ تر کھنچاؤ کے آخر میں۔ روزمرہ کام ہو جاتے ہیں۔", moderate: "درمیانہ درد (4 سے 6/10)، کبھی نیند کھلتی ہے اور کپڑے پہننے یا ہاتھ بڑھانے میں مشکل ہوتی ہے۔", high: "تیز درد (7 سے 10/10)، اکثر راتوں میں نیند خراب ہوتی ہے اور بازو اکڑنے سے پہلے ہی درد کرتا ہے۔", severe_unable: "بہت شدید درد ہے یا کپڑے پہننے جیسے بنیادی کام نہیں ہو پاتے۔" } }, pacingTrack: { label: "کندھے کو آہستہ حرکت دینے میں کتنا ڈر لگتا ہے؟", options: { calm_first: "بہت ڈر یا فکر ہے کہ کہیں مسئلہ بڑھ نہ جائے", standard: "آہستہ حرکت آزمانے میں اطمینان ہے" } }, escalation: { label: "کیا آپ نے 3 ماہ یا اس سے زیادہ باقاعدہ کندھے کی ورزش کی ہے، مگر آرام نہیں آیا؟", options: { yes: "ہاں", no: "نہیں" } } } },
  "4700": { title: "درد، روزمرہ حرکت اور بہتری", fields: { irritabilityLevel: { label: "درد اور روزمرہ کاموں میں کون سی بات آپ پر زیادہ لاگو ہوتی ہے؟", options: { low: "ہلکا درد (0 سے 3/10)، زیادہ تر کھنچاؤ کے آخر میں۔ روزمرہ کام ہو جاتے ہیں۔", moderate: "درمیانہ درد (4 سے 6/10)، کبھی نیند کھلتی ہے اور کپڑے پہننے یا ہاتھ بڑھانے میں مشکل ہوتی ہے۔", high: "تیز درد (7 سے 10/10)، اکثر راتوں میں نیند خراب ہوتی ہے اور بازو اکڑنے سے پہلے ہی درد کرتا ہے۔", severe_unable: "بہت شدید درد ہے یا کپڑے پہننے جیسے بنیادی کام نہیں ہو پاتے۔" } }, pacingTrack: { label: "کندھے کو آہستہ حرکت دینے میں کتنا ڈر لگتا ہے؟", options: { calm_first: "بہت ڈر یا فکر ہے کہ کہیں مسئلہ بڑھ نہ جائے", standard: "آہستہ حرکت آزمانے میں اطمینان ہے" } }, escalation: { label: "کیا آپ نے 3 ماہ یا اس سے زیادہ باقاعدہ کندھے کی ورزش کی ہے، مگر آرام نہیں آیا؟", options: { yes: "ہاں", no: "نہیں" } } } },
  "4710": { title: "کندھے کی پچھلی حالت", questionText: "کیا آپ کا کندھا کبھی اپنی جگہ سے نکلا ہے؟", patientText: "اسے بھی شمار کریں اگر کندھا نکل کر فوراً خود واپس اپنی جگہ آ گیا ہو۔", options: { never: "نہیں، بس ڈھیلا لگتا ہے، درد کرتا ہے یا ٹک ٹک کرتا ہے", once_checked: "ہاں، پہلے ایک بار نکلا تھا اور ڈاکٹر نے جانچ لیا تھا", once_unchecked: "ہاں، ایک بار حال ہی میں یا سخت چوٹ کے بعد نکلا تھا، مگر جانچ نہیں ہوئی", multiple: "ہاں، ایک سے زیادہ بار" } },
  "4750": { title: "درد، روزمرہ حرکت اور بہتری", fields: { irritabilityLevel: { label: "درد اور روزمرہ کاموں میں کون سی بات آپ پر زیادہ لاگو ہوتی ہے؟", options: { low: "ہلکا درد (0 سے 3/10)، زیادہ تر کھنچاؤ کے آخر میں۔ روزمرہ کام ہو جاتے ہیں۔", moderate: "درمیانہ درد (4 سے 6/10)، کبھی نیند کھلتی ہے اور کپڑے پہننے یا ہاتھ بڑھانے میں مشکل ہوتی ہے۔", high: "تیز درد (7 سے 10/10)، اکثر راتوں میں نیند خراب ہوتی ہے اور بازو اکڑنے سے پہلے ہی درد کرتا ہے۔", severe_unable: "بہت شدید درد ہے یا کپڑے پہننے جیسے بنیادی کام نہیں ہو پاتے۔" } }, pacingTrack: { label: "کندھے کو آہستہ حرکت دینے میں کتنا ڈر لگتا ہے؟", options: { calm_first: "بہت ڈر یا فکر ہے کہ کہیں مسئلہ بڑھ نہ جائے", standard: "آہستہ حرکت آزمانے میں اطمینان ہے" } }, escalation: { label: "کیا آپ نے 3 ماہ یا اس سے زیادہ باقاعدہ کندھے کی ورزش کی ہے، مگر آرام نہیں آیا؟", options: { yes: "ہاں", no: "نہیں" } } } },
  "4840": { patientTitle: "کندھے کے اوپر والے جوڑ میں گھساؤ" },
  "4850": { patientTitle: "کندھے کے جوڑ میں گھساؤ" },
  "4920": { patientTitle: "اگلا قدم: ڈاکٹر یا فزیوتھراپسٹ سے معائنہ", primaryDiagnosis: "آپ کے جوابوں سے لگتا ہے کہ بالمشافہ معائنہ بہتر اگلا قدم ہے۔ ڈاکٹر یا فزیوتھراپسٹ آپ کے لیے مناسب دیکھ بھال چننے میں مدد دے سکتا ہے۔" },
  "4810_high": { patientTitle: "فریزَن شولڈر: درد والا مرحلہ" },
  "4810_mod_low": { patientTitle: "فریزَن شولڈر: اکڑن والا مرحلہ" },
  "4870_anterior": { patientTitle: "کندھے کا اگلا حصہ ڈھیلا" },
  "4870_posterior": { patientTitle: "کندھے کا پچھلا حصہ ڈھیلا" },
};

const simpleProgressFields: NodeCopy["fields"] = {
  irritabilityLevel: { label: "Which answer best describes your pain and daily life?", options: {
    low: "Mild pain (0 to 3/10), mostly at the end of a stretch. I can do my daily tasks.",
    moderate: "Pain is 4 to 6/10. It sometimes wakes me and makes dressing or reaching hard.",
    high: "Pain is 7 to 10/10. It disturbs my sleep most nights. Pain starts before my arm reaches its stiff limit.",
    severe_unable: "Pain is very bad, or I cannot do basic tasks like getting dressed.",
  } },
  pacingTrack: { label: "How worried are you about gently moving your shoulder?", options: { calm_first: "Very worried I might make it worse", standard: "I feel okay trying gentle movement" } },
  escalation: { label: "Have you tried shoulder exercises regularly for 3 months or more without feeling better?", options: { yes: "Yes", no: "No" } },
};

const englishCopy: Record<string, NodeCopy> = {
  "0110": { title: "Where does your shoulder hurt?", patientText: "Choose the spot that bothers you most." },
  "0200_shoulder": { patientText: "Tell us how your shoulder feels, when the pain began, and your age.", fields: {
    mainFeeling: { label: "What does your shoulder feel like most?", options: { stiff: "Stiff; hard to lift or turn", loose_or_slipping: "Loose, slips, clunks, or gives way", top_bone_ache: "Sharp or sore on the bump at the top", deep_ache: "Deep ache, tiredness, or general pain" } },
    onsetType: { label: "How did the pain begin?", options: { gradual: "Came on slowly; no clear injury", repetitive: "Built up after repeated pushing, lifting, or sports", sudden_trauma: "Started after a fall, accident, hit, or shoulder slipping out" } },
    ageGroup: { label: "How old are you?", options: { under_40: "Under 40", "40_to_65": "40 to 65", over_65: "Over 65" } },
    duration: { label: "How long have you had shoulder pain?", options: { under_4w: "Less than 4 weeks", "1_to_3m": "1 to 3 months", "3_to_9m": "Over 3 months, up to 9 months", over_9m: "Over 9 months" } },
    healthHistory: { label: "Do any of these apply? Choose all that fit.", options: { diabetes: "Diabetes or prediabetes", thyroid: "Thyroid problem", high_cholesterol: "High cholesterol or another blood-fat problem", prior_frozen_other_arm: "Frozen shoulder in my other arm before", prior_dislocation: "My shoulder came out of place before, even if it went back by itself", prior_surgery: "Surgery on this shoulder before", hypermobility: "Very bendy or double-jointed joints", heavy_pushing_or_overhead: "Regular heavy pushing or sports/work with my arms overhead", none: "None of these" } },
  } },
  "100": { patientText: "Before trying any movements, choose all the groups that fit you. Leave them all blank if none fit.", redFlags: {
    rf_infection: "Fever, chills, weight loss without trying, or a shoulder that is hot, red, swollen, or leaking fluid.",
    rf_vascular_cardiac: "Chest pressure, trouble breathing, jaw pain, nausea, swelling in the armpit that is growing, or an arm that is cold, pale, or blue.",
    rf_trauma_locked: "A recent fall, accident, seizure, or electric shock followed by a new bump or change in shape, a shoulder that cannot turn outward, or suddenly being unable to lift your arm above shoulder height.",
    rf_neuro_emergency: "Trouble walking or keeping balance, bladder or bowel changes, or numbness or weakness spreading through your whole arm or hand.",
    rf_systemic_postop: "Severe pain that never eases, even lying down; sudden stiffness in both shoulders and hips if age 50 or older; or major loss of movement after shoulder surgery.",
  } },
  "150": { title: "Where does the pain start?", questionText: "Does the pain start in your neck and travel down your arm?", options: { "1": "Starts in my neck and goes down my arm", "2": "Stays around my shoulder or upper arm" } },
  "200": { title: "Neck and arm check", questionText: "Look slightly up and tilt your head toward the sore shoulder. Then try resting your sore hand on top of your head. Which answer fits?", patientText: "Move gently. Do not force your neck or arm.", options: { "1": "Tilting my neck sends sharp, burning pain or pins and needles below my elbow, or putting my hand on my head eases the pain", "2": "My neck and shoulder hurt about the same", "3": "Neither; the pain stays around my shoulder or upper arm" } },
  "3000": { title: "Arm lift check", questionText: "How high can you lift your arm?", patientText: "1. Lift your sore arm forward and overhead by yourself. 2. Now help it up with your other hand, or walk your fingers up a wall. Keep the sore shoulder relaxed.", options: { "1": "Both ways stop before my arm reaches overhead and feel stiff or blocked", "2": "My good arm lifts it much higher easily", "3": "I can lift my arm overhead by myself" } },
  "3100": { title: "Turn your arm outward", questionText: "How far can your sore arm turn outward?", patientText: "1. Keep both elbows tucked against your sides and hold a broom handle or stick. 2. Use your good hand to gently push your sore forearm outward. Compare with your other arm.", options: { "1": "It stops much sooner than my other arm", "2": "It turns almost as far as my other arm" } },
  "3150": { title: "Hand behind your back and how the joint feels", patientText: "Reach your sore hand behind your back as if tucking in a shirt. Compare with your other side.", fields: { handBehindBack: { label: "How high can you reach?", options: { limited: "Much lower, or it feels stiff and sore", similar: "Almost as high as the other side" } }, jointFeel: { label: "When your shoulder reaches its tight spot or moves, what do you feel?", options: { grinding: "Hard grinding, crunching, or a hard stop", smooth: "Smooth tightness or a deep ache" } } } },
  "3500": { title: "Bring your arm across and press the bump", questionText: "Does this hurt on top of your shoulder?", patientText: "Gently bring your arm across your chest. Press the bony bump on top of your shoulder with one fingertip.", options: { "1": "Yes, it hurts right on the bump at the top", "2": "No, the bump at the top does not hurt" } },
  "3510": { title: "Quick outward turn check", questionText: "How does your shoulder turn outward?", patientText: "Keep your elbow tucked against your side. Hold a broom handle or stick. Use your good hand to gently move your sore forearm outward.", options: { "1": "It turns outward smoothly without stopping", "2": "It feels stiff or stuck when turning outward" } },
  "3700": { title: "Movement that hurts or feels loose", questionText: "Which movement makes your shoulder ache, clunk, tire quickly, or feel like it could slip?", options: { "1": "Reaching up and back, like throwing, reaching into a back seat, or giving a high five", "2": "Pushing forward, like push-ups, bench press, or a heavy door; or reaching across my chest, like using a seat belt or taking off a shirt", "3": "Both, or my shoulder feels loose in many positions", "4": "None; it mostly feels stiff" } },
  "4710": { title: "Shoulder history", questionText: "Has your shoulder ever come out of place?", patientText: "Count it even if it went back in by itself right away.", options: { never: "No. It only feels loose, aches, or clunks", once_checked: "Yes, once in the past, and a doctor checked it", once_unchecked: "Yes, once recently or after a bad injury, and no doctor has checked it", multiple: "Yes, more than once" } },
  "4100": { title: "Pain, movement, and progress", fields: simpleProgressFields },
  "4500": { title: "Pain, movement, and progress", fields: simpleProgressFields },
  "4700": { title: "Pain, movement, and progress", fields: simpleProgressFields },
  "4750": { title: "Pain, movement, and progress", fields: simpleProgressFields },
};

type MixedCopy = { source: string; before: string; raw: string; after?: string };
const mixedUrduDiagnosis: Record<string, MixedCopy> = {
  "300": { source: "Your answers suggest your neck may be causing or adding to your shoulder pain. Book a routine appointment with a doctor or physiotherapist before starting shoulder exercises.", before: "آپ کے جواب سے لگتا ہے کہ درد گردن سے آ سکتا ہے یا گردن کندھے کے درد میں حصہ ڈال رہی ہے۔ ڈاکٹر یا فزیوتھراپسٹ سے معمول کا وقت لیں۔", raw: " before starting shoulder exercises." },
  "310": { source: "Your pain, new stiffness, or loss of movement after surgery needs a doctor to check it before you try shoulder exercises. Contact your doctor promptly and ask for a priority appointment.", before: "آپ کے درد، نئی اکڑن یا سرجری کے بعد حرکت کم ہونے کی ڈاکٹر سے جانچ ضروری ہے", raw: " before you try shoulder exercises.", after: " جلد ڈاکٹر سے رابطہ کریں اور ترجیحی وقت مانگیں۔" },
  "999": { source: "You selected a warning sign that needs medical care today. Do not try shoulder exercises until a doctor says it is safe.", before: "آپ نے ایسی علامت چنی ہے جس کے لیے آج ہی طبی مدد لینی چاہیے۔", raw: " Do not try shoulder exercises until a doctor says it is safe." },
  "3950": { source: "Your answers do not show a clear shoulder pattern. Arrange an in-person check with a physiotherapist or doctor before starting exercises.", before: "آپ کے جواب کسی ایک واضح کندھے کے مسئلے کی طرف اشارہ نہیں کرتے۔ فزیوتھراپسٹ یا ڈاکٹر سے بالمشافہ معائنہ کروائیں", raw: " before starting exercises." },
  "3982": { source: "Back-of-shoulder aching, clunking, or unsteadiness during pushing tasks (like push-ups, bench press, or heavy doors) points to reduced stability at the back of the shoulder joint. Most non-dislocating cases respond well to targeted control and strengthening exercises.", before: "دھکا دینے والے کاموں (جیسے پش اپ، بینچ پریس یا بھاری دروازہ) میں کندھے کے پچھلے حصے میں درد، ٹک ٹک یا ڈھیلا پن، جوڑ کے پچھلے حصے کے کم مستحکم ہونے کی طرف اشارہ کرتا ہے۔", raw: " Most non-dislocating cases respond well to targeted control and strengthening exercises." },
};

const mixedUrduPatientText: Record<string, MixedCopy> = {
  "200": { source: "Try these movements gently. Do not force your neck or arm.", before: "یہ حرکتیں آہستہ کریں۔", raw: " Do not force your neck or arm." },
  "3700": { source: "Think about movements you have already done. Do not force your shoulder into an uncomfortable position.", before: "اب تک کی گئی حرکتوں کے بارے میں سوچیں۔", raw: " Do not force your shoulder into an uncomfortable position." },
};

const uiUrdu: Record<string, string> = {
  Back: "واپس",
  Continue: "جاری رکھیں",
  "Start Over": "دوبارہ شروع کریں",
  "None of these": "ان میں سے کوئی نہیں",
  "Try again": "دوبارہ کوشش کریں",
  "Start new": "نئی جانچ شروع کریں",
  "Discard saved assessment": "محفوظ جانچ حذف کریں",
  "Retry": "دوبارہ کوشش کریں",
  "Retry saving": "دوبارہ محفوظ کریں",
  "Retry recommendations": "تجاویز دوبارہ حاصل کریں",
  "Generate rehabilitation plan": "بحالی کا منصوبہ بنائیں",
  "Save exercises": "ورزشیں محفوظ کریں",
  Resume: "جاری رکھیں",
  "View results": "نتائج دیکھیں",
  "This step is unavailable. Please restart.": "یہ مرحلہ دستیاب نہیں۔ براہِ کرم دوبارہ شروع کریں۔",
};

export const shoulderNodeIds = new Set(Object.keys(urduCopy));

export function isShoulderNode(nodeId: string): boolean {
  return shoulderNodeIds.has(nodeId);
}

export function shoulderUiText(locale: ShoulderLocale, text: string): string {
  return locale === "ur" ? uiUrdu[text] ?? text : text;
}

export function localizeShoulderNode(node: Node, locale: ShoulderLocale): Node {
  const copy = locale === "ur" ? urduCopy[node.id] : englishCopy[node.id];
  if (!copy) return node;
  const localized: Node = { ...node };
  if (copy.title) localized.title = copy.title;
  if (copy.patientText && "patientText" in localized) localized.patientText = copy.patientText;
  if (copy.questionText && "questionText" in localized) localized.questionText = copy.questionText;
  if (copy.patientTitle && localized.type === "diagnosis") localized.patientTitle = copy.patientTitle;
  if (copy.primaryDiagnosis && localized.type === "diagnosis" && !mixedDiagnosisParts(node.id, locale, localized.primaryDiagnosis)) localized.primaryDiagnosis = copy.primaryDiagnosis;
  if (copy.options && "options" in localized && localized.options) {
    localized.options = localized.options.map((option) => ({ ...option, label: copy.options?.[option.value] ?? option.label }));
  }
  if (copy.hotspots && localized.type === "body_map") {
    localized.hotspots = localized.hotspots.map((spot) => ({ ...spot, label: copy.hotspots?.[spot.value] ?? spot.label }));
  }
  if (copy.fields && localized.type === "patient_profile") {
    localized.fields = localized.fields.map((field) => {
      const fieldCopy = copy.fields?.[field.key];
      return fieldCopy ? { ...field, label: fieldCopy.label ?? field.label, options: field.options.map((option) => ({ ...option, label: fieldCopy.options?.[option.value] ?? option.label })) } : field;
    });
  }
  if (copy.redFlags && localized.type === "screening") {
    localized.redFlags = localized.redFlags.map((flag) => ({ ...flag, text: copy.redFlags?.[flag.id] ?? flag.text }));
  }
  if (copy.nextSteps && localized.type === "diagnosis" && localized.nextSteps) {
    localized.nextSteps = localized.nextSteps.map((step) => copy.nextSteps?.[step] ?? step);
  }
  return localized;
}

export function isRawEnglishDiagnosisText(nodeId: string, field: "primaryDiagnosis" | "nextStep", text?: string): boolean {
  if (field === "primaryDiagnosis" && mixedUrduDiagnosis[nodeId]) return true;
  const copy = urduCopy[nodeId];
  if (!copy) return true;
  if (field === "primaryDiagnosis") return !copy.primaryDiagnosis;
  return !copy.nextSteps || !text || copy.nextSteps[text] === undefined;
}

export function shoulderCopyCatalog(): Record<string, NodeCopy> {
  return urduCopy;
}

export function shoulderLocaleCatalog(locale: ShoulderLocale): Record<string, NodeCopy> {
  return locale === "ur" ? urduCopy : englishCopy;
}

export function mixedDiagnosisParts(nodeId: string, locale: ShoulderLocale, source: string): MixedCopy | null {
  const parts = locale === "ur" ? mixedUrduDiagnosis[nodeId] : undefined;
  return parts?.source === source ? parts : null;
}

export function mixedPatientTextParts(nodeId: string, locale: ShoulderLocale, source: string): MixedCopy | null {
  const parts = locale === "ur" ? mixedUrduPatientText[nodeId] : undefined;
  return parts?.source === source ? parts : null;
}
