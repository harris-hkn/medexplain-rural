const MEDICAL_TESTS = [
  {
    "id": "cholesterol",
    "name": "Total cholesterol",
    "category": "normal",
    "priority": 3,
    "value": 170,
    "unit": "mg/dL",
    "referenceRange": "Below 200 mg/dL",
    "explanation": "Cholesterol is a type of fat in the blood. This example number alone cannot describe your heart health.",
    "question": "What do all my cholesterol numbers mean together?",
    "ur": {
      "name": "کولیسٹرول",
      "explanation": "کولیسٹرول خون میں موجود چکنائی کی ایک قسم ہے۔",
      "question": "کولیسٹرول کی مختلف اقسام کا کیا مطلب ہے؟"
    }
  },
  {
    "id": "creatinine",
    "name": "Creatinine",
    "category": "normal",
    "priority": 3,
    "value": 0.9,
    "unit": "mg/dL",
    "referenceRange": "0.6 to 1.3 mg/dL",
    "explanation": "Creatinine is a waste product in the blood. This test can help a health worker check how the kidneys are working.",
    "question": "What does this result say about my kidneys?",
    "ur": {
      "name": "کریاٹینین",
      "explanation": "کریاٹینین ایک فاضل مادہ ہے۔ اسے جانچ کر گردوں کے کام کا اندازہ لگانے میں مدد ملتی ہے۔",
      "question": "یہ ٹیسٹ گردوں کے بارے میں کیا بتاتا ہے؟"
    }
  },
  {
    "id": "sodium",
    "name": "Sodium",
    "category": "normal",
    "priority": 3,
    "value": 140,
    "unit": "mmol/L",
    "referenceRange": "135 to 145 mmol/L",
    "explanation": "Sodium is a salt in the blood. The body needs the right balance of salt and water.",
    "question": "Is my sodium result in the range for this lab?",
    "ur": {
      "name": "سوڈیم",
      "explanation": "سوڈیم جسم میں پانی کا توازن برقرار رکھنے میں مدد دیتا ہے۔",
      "question": "سوڈیم کی مقدار کو کیسے سمجھوں؟"
    }
  },
  {
    "id": "potassium",
    "name": "Potassium",
    "category": "normal",
    "priority": 3,
    "value": 4.1,
    "unit": "mmol/L",
    "referenceRange": "3.5 to 5.1 mmol/L",
    "explanation": "Potassium is a mineral that helps the muscles and heart work. A health worker looks at it with other information.",
    "question": "What does my potassium result mean for me?",
    "ur": {
      "name": "پوٹاشیم",
      "explanation": "پوٹاشیم دل اور پٹھوں کے کام میں مدد دیتا ہے۔",
      "question": "پوٹاشیم کا ٹیسٹ کیوں کیا جاتا ہے؟"
    }
  },
  {
    "id": "platelets",
    "name": "Platelets",
    "category": "normal",
    "priority": 3,
    "value": 250,
    "unit": "×10⁹/L",
    "referenceRange": "150 to 400 ×10⁹/L",
    "explanation": "Platelets are tiny parts of blood that help stop bleeding. This number is only an example.",
    "question": "What do my blood count results mean?",
    "ur": {
      "name": "پلیٹ لیٹس",
      "explanation": "پلیٹ لیٹس خون کو جمنے اور بہنا روکنے میں مدد دیتے ہیں۔",
      "question": "پلیٹ لیٹس کی گنتی سے کیا پتہ چلتا ہے؟"
    }
  },
  {
    "id": "hemoglobin",
    "name": "Hemoglobin",
    "category": "below",
    "priority": 2,
    "value": 11.2,
    "unit": "g/dL",
    "referenceRange": "12.0 to 16.0 g/dL",
    "explanation": "Hemoglobin is part of red blood cells. It carries oxygen around the body. This example alone does not explain why a result is marked this way.",
    "question": "What could this hemoglobin result mean for me?",
    "ur": {
      "name": "ہیموگلوبن",
      "explanation": "ہیموگلوبن خون کے سرخ خلیوں میں ہوتا ہے اور جسم میں آکسیجن پہنچاتا ہے۔",
      "question": "ہیموگلوبن کی مقدار کو کیسے سمجھوں؟"
    }
  },
  {
    "id": "wbc",
    "name": "White blood cells",
    "category": "above",
    "priority": 1,
    "value": 11.2,
    "unit": "×10⁹/L",
    "referenceRange": "4.0 to 11.0 ×10⁹/L",
    "explanation": "White blood cells help the body fight infection. A health worker looks at this number with symptoms and other results.",
    "question": "Should I talk about this result at my next visit?",
    "ur": {
      "name": "خون کے سفید خلیے",
      "explanation": "خون کے سفید خلیے جسم کو انفیکشن سے لڑنے میں مدد دیتے ہیں۔",
      "question": "سفید خلیوں کی تعداد کیا ظاہر کرتی ہے؟"
    }
  },
  {
    "id": "fasting-sugar",
    "name": "Blood sugar (fasting)",
    "category": "above",
    "priority": 1,
    "value": 180,
    "unit": "mg/dL",
    "referenceRange": "70 to 99 mg/dL",
    "explanation": "Fasting blood sugar is checked after not eating for a set time. Only a health worker can explain what a real result means.",
    "question": "What does this fasting blood sugar test show?",
    "ur": {
      "name": "خالی پیٹ شوگر",
      "explanation": "یہ ٹیسٹ کچھ وقت کھائے بغیر خون میں شکر کی مقدار بتاتا ہے۔",
      "question": "اس ٹیسٹ سے پہلے کتنی دیر خالی پیٹ رہنا چاہیے؟"
    }
  }
];
if (typeof module !== "undefined") module.exports = MEDICAL_TESTS;
