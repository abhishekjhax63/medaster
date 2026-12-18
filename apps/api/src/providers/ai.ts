import type { AiSafetyMeta, MedicineInfo } from '@medaster/shared-types';
import { env } from '../env.js';
import { logger } from '../lib/logger.js';
import { serviceUnavailable } from '../lib/errors.js';

export interface ChatImage {
  dataBase64: string;
  mimeType: string;
}

export interface ChatTurn {
  role: 'user' | 'assistant' | 'system';
  content: string;
  /** Optional inline media (images / PDFs) attached to this turn. */
  images?: ChatImage[];
}

export interface AiChatResult {
  content: string;
  safety: AiSafetyMeta;
  provider: string;
  model: string;
  usage?: number;
}

export interface AiVisionResult {
  content: string;
  provider: string;
  model: string;
}

export interface PrescriptionDraft {
  rawText: string;
  medicines: {
    medicineName: string | null;
    strength: string | null;
    instructions: string | null;
    frequency: string | null;
    duration: string | null;
    confidence: number;
    uncertain: boolean;
  }[];
  doctorInstructions: string | null;
  ocrProvider: string;
  confidence: number;
  notice?: string;
  isDemo?: boolean;
}

export interface AiProvider {
  readonly name: string;
  readonly configured: boolean;
  chat(turns: ChatTurn[]): Promise<AiChatResult>;
  vision(prompt: string, imageBase64: string, mimeType: string): Promise<AiVisionResult>;
  extractPrescription(imageBase64: string, mimeType: string): Promise<PrescriptionDraft>;
  explainMedicine(query: string, imageBase64?: string, mimeType?: string): Promise<MedicineInfo>;
}

/** Guardrail system prompt — applied to every provider call. */
export const MEDA_AI_SYSTEM_PROMPT = `You are MEDASTER AI, a medical INFORMATION assistant. Strict rules:
1. You are NOT a licensed doctor and must never claim to be one.
2. Never provide a definitive diagnosis. Never prescribe or change medication dosages.
3. Never advise stopping prescribed medication without clinician guidance.
4. Explain medical topics in clear, plain, accessible language.
5. Always encourage consulting a qualified medical professional.
6. If the user describes emergency warning signs (chest pain, difficulty breathing, heavy bleeding, stroke signs, loss of consciousness, severe allergic reaction, suicidal thoughts), immediately urge them to call local emergency services (112 in India) or go to the nearest emergency department.
7. Never invent missing prescription details. If information is unclear, say so and ask the user to verify.
8. Reply concisely and structure long answers with short headings or bullet points.`;

const EMERGENCY_PATTERNS = [
  /chest pain/i,
  /can'?t breathe|difficulty breathing|shortness of breath/i,
  /severe bleeding|heavy bleeding|bleeding heavily/i,
  /unconscious|fainted|not breathing/i,
  /stroke|slurred speech|face drooping|weakness on one side/i,
  /suicid|kill myself|end my life/i,
  /severe allergic|anaphyla/i,
  /seizure|convulsion/i,
  /poison|overdose/i,
];

export function detectEmergency(text: string): boolean {
  return EMERGENCY_PATTERNS.some((pattern) => pattern.test(text));
}

export function buildSafetyMeta(text: string): AiSafetyMeta {
  const urgent = detectEmergency(text);
  return {
    isMedicalAdvice: true,
    disclaimer:
      'MEDASTER AI provides general health information only — it is not a medical diagnosis and does not replace advice from a qualified doctor.',
    urgency: urgent ? 'URGENT' : 'NONE',
    warnings: urgent
      ? [
          'This may describe a medical emergency. Call your local emergency number (112 in India) or go to the nearest emergency department immediately.',
        ]
      : [],
  };
}

// ---------------------------------------------------------------------------
// Deterministic, safety-first provider used when no AI key is configured.
// It never fabricates a diagnosis and clearly labels itself as limited mode.
// ---------------------------------------------------------------------------

const MOCK_TOPICS: { match: RegExp; title: string; body: string }[] = [
  {
    match: /fever|temperature/i,
    title: 'Fever',
    body: 'Fever is a common response to infection. Stay hydrated, rest, and monitor your temperature. Seek medical care if fever is above 39°C, lasts more than 3 days, or is accompanied by severe headache, rash, confusion or breathlessness.',
  },
  {
    match: /headache|migraine/i,
    title: 'Headache',
    body: 'Most headaches are not serious. Hydration, rest and limiting screen time often help. Seek urgent care for a sudden severe "worst-ever" headache, headache with fever and neck stiffness, weakness, vision changes or after a head injury.',
  },
  {
    match: /diabet|sugar|blood sugar/i,
    title: 'Diabetes',
    body: 'Diabetes management typically involves monitoring blood glucose, diet, physical activity and prescribed medication. Never change insulin or tablet doses without your doctor. Watch for hypoglycaemia signs: sweating, shakiness, confusion, palpitations.',
  },
  {
    match: /blood pressure|hypertension|\bbp\b/i,
    title: 'Blood pressure',
    body: 'High blood pressure is often symptomless and is managed with lifestyle changes and prescribed medication. Measure regularly, reduce salt, and never stop prescribed medication on your own.',
  },
  {
    match: /prescription|medicine|tablet|dose|dosage/i,
    title: 'Medicines',
    body: 'Always follow the dose written on your prescription and dispensed label. If any instruction is unclear or unreadable, contact the prescribing doctor or pharmacist to confirm before taking it. Do not adjust doses yourself.',
  },
  {
    match: /diet|nutrition|food/i,
    title: 'Nutrition',
    body: 'A balanced diet emphasises vegetables, whole grains, adequate protein and limited added sugar and salt. For condition-specific diets (diabetes, kidney disease, pregnancy) follow guidance from a registered dietitian.',
  },
  {
    match: /exercise|workout|walk/i,
    title: 'Exercise',
    body: 'Aim for about 150 minutes of moderate activity per week, plus strength work twice a week, adapted to your fitness. Stop and seek medical advice if you experience chest pain, dizziness or unusual breathlessness during activity.',
  },
];

class MockAiProvider implements AiProvider {
  readonly name = 'mock';
  readonly configured = true;

  async chat(turns: ChatTurn[]): Promise<AiChatResult> {
    const lastTurn = [...turns].reverse().find((t) => t.role === 'user');
    const lastUser = lastTurn?.content ?? '';
    const hasImages = (lastTurn?.images?.length ?? 0) > 0;
    const safety = buildSafetyMeta(lastUser);

    let answer: string;
    if (hasImages) {
      answer =
        'I received your image, but image understanding is unavailable because no AI vision provider is configured. Set AI_PROVIDER and AI_API_KEY to let MEDASTER AI read documents, prescriptions and medicine photos.';
    } else if (safety.urgency === 'URGENT') {
      answer =
        'I am concerned about what you have described. This may be a medical emergency. Please call your local emergency number (112 in India) or go to the nearest emergency department immediately. If you are not alone, tell someone nearby. MEDASTER Emergency SOS can also alert your saved contacts with your location.';
    } else {
      const topic = MOCK_TOPICS.find((t) => t.match.test(lastUser));
      if (topic) {
        answer = `Here is general information about ${topic.title}:\n\n${topic.body}`;
      } else {
        answer = [
          'I can share general health information, but I could not find a specific match in my current (limited offline) knowledge base.',
          '',
          'To help you better:',
          '- Describe your main symptom and how long it has lasted.',
          '- Mention any relevant condition or medication you take.',
          '',
          'For anything urgent or personal, please consult a qualified doctor.',
        ].join('\n');
      }
    }

    return {
      content: answer,
      safety,
      provider: this.name,
      model: 'meda-safety-offline-v1',
    };
  }

  async vision(_prompt: string, _imageBase64: string, _mimeType: string): Promise<AiVisionResult> {
    return {
      content:
        'Image analysis is unavailable because no AI vision provider is configured. Set AI_PROVIDER and AI_API_KEY to enable document and medicine image understanding.',
      provider: this.name,
      model: 'meda-safety-offline-v1',
    };
  }

  async extractPrescription(): Promise<PrescriptionDraft> {
    return {
      rawText: '',
      medicines: [],
      doctorInstructions: null,
      ocrProvider: 'unavailable',
      confidence: 0,
      isDemo: false,
      notice:
        'Prescription scanning requires a configured OCR/AI vision provider. No text was extracted — MEDASTER never invents prescription details. Configure AI_PROVIDER and AI_API_KEY to enable this feature.',
    };
  }

  async explainMedicine(query: string): Promise<MedicineInfo> {
    return {
      query,
      genericName: null,
      brandNames: [],
      commonUse: null,
      strength: null,
      commonSideEffects: [],
      precautions: [],
      storage: null,
      interactions: [],
      source: 'unavailable',
      confidence: 0,
      uncertain: true,
    };
  }
}

class OpenAiProvider implements AiProvider {
  readonly name = 'openai';
  constructor(private readonly apiKey: string) {}
  get configured() {
    return Boolean(this.apiKey);
  }

  private async call(messages: unknown[], model: string, maxTokens = 2048): Promise<string> {
    if (!this.configured) throw serviceUnavailable('AI provider is not configured');
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      // temperature low for factual replies; max_tokens caps latency.
      body: JSON.stringify({ model, messages, temperature: 0.3, max_tokens: maxTokens }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      logger.warn('AI provider error', { status: res.status, body: text.slice(0, 300) });
      throw serviceUnavailable('AI provider returned an error', { status: res.status });
    }
    const data = (await res.json()) as { choices: { message: { content: string } }[] };
    return data.choices?.[0]?.message?.content ?? '';
  }

  async chat(turns: ChatTurn[]): Promise<AiChatResult> {
    const hasImages = turns.some((t) => (t.images ?? []).some((i) => i.mimeType.startsWith('image/')));
    const messages = turns.map((t) => {
      // OpenAI's image_url only accepts image media types.
      const images = (t.images ?? []).filter((image) => image.mimeType.startsWith('image/'));
      if (images.length === 0) return { role: t.role, content: t.content };
      return {
        role: t.role,
        content: [
          ...(t.content ? [{ type: 'text', text: t.content }] : []),
          ...images.map((image) => ({
            type: 'image_url',
            image_url: { url: `data:${image.mimeType};base64,${image.dataBase64}` },
          })),
        ],
      };
    });
    const content = await this.call(
      [{ role: 'system', content: MEDA_AI_SYSTEM_PROMPT }, ...messages],
      hasImages ? env.aiVisionModel : env.aiModel,
    );
    const lastUser = [...turns].reverse().find((t) => t.role === 'user')?.content ?? '';
    return { content, safety: buildSafetyMeta(`${lastUser} ${content}`), provider: this.name, model: env.aiModel };
  }

  async vision(prompt: string, imageBase64: string, mimeType: string): Promise<AiVisionResult> {
    const content = await this.call(
      [
        { role: 'system', content: MEDA_AI_SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: `data:${mimeType};base64,${imageBase64}` } },
          ],
        },
      ],
      env.aiVisionModel,
    );
    return { content, provider: this.name, model: env.aiVisionModel };
  }

  async extractPrescription(imageBase64: string, mimeType: string): Promise<PrescriptionDraft> {
    const prompt = `Extract the prescription from this image. Respond ONLY with JSON of the form:
{"rawText": string, "medicines": [{"medicineName": string|null, "strength": string|null, "instructions": string|null, "frequency": string|null, "duration": string|null, "confidence": number, "uncertain": boolean}], "doctorInstructions": string|null, "confidence": number}
Where confidence is 0-1. Mark any field you cannot read clearly as null with "uncertain": true. NEVER guess medicine names or doses.`;
    const result = await this.vision(prompt, imageBase64, mimeType);
    try {
      const jsonText = result.content.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(jsonText) as Omit<PrescriptionDraft, 'ocrProvider'>;
      return { ...parsed, ocrProvider: `${this.name}:${result.model}` };
    } catch {
      return {
        rawText: result.content,
        medicines: [],
        doctorInstructions: null,
        ocrProvider: `${this.name}:${result.model}`,
        confidence: 0,
        notice: 'The document text could not be parsed into structured fields. Please verify the raw text.',
      };
    }
  }

  async explainMedicine(query: string, imageBase64?: string, mimeType?: string): Promise<MedicineInfo> {
    let visionText = '';
    if (imageBase64 && mimeType) {
      const vision = await this.vision(
        'Identify the medicine in this image. If you cannot identify it with high confidence, say so explicitly. Do not guess.',
        imageBase64,
        mimeType,
      );
      visionText = vision.content;
    }
    const prompt = `Provide general information about the medicine "${query}". Respond ONLY with JSON:
{"genericName": string|null, "brandNames": string[], "commonUse": string|null, "strength": string|null, "commonSideEffects": string[], "precautions": string[], "storage": string|null, "interactions": string[], "confidence": number, "uncertain": boolean}
Never invent information. If unsure, set uncertain true and leave fields null/empty.`;
    const result = await this.chat([{ role: 'user', content: `${prompt}\n\nImage context: ${visionText}` }]);
    try {
      const jsonText = result.content.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(jsonText) as Omit<MedicineInfo, 'query' | 'source'>;
      return { ...parsed, query, source: `${this.name}:${env.aiModel}` };
    } catch {
      return {
        query,
        genericName: null,
        brandNames: [],
        commonUse: result.content,
        strength: null,
        commonSideEffects: [],
        precautions: [],
        storage: null,
        interactions: [],
        source: `${this.name}:${env.aiModel}`,
        confidence: 0.2,
        uncertain: true,
      };
    }
  }
}

class GeminiProvider implements AiProvider {
  readonly name = 'gemini';
  constructor(private readonly apiKey: string) {}
  get configured() {
    return Boolean(this.apiKey);
  }

  private url(model: string): string {
    return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  }

  private async call(body: unknown, model: string): Promise<string> {
    if (!this.configured) throw serviceUnavailable('AI provider is not configured');
    const res = await fetch(this.url(model), {
      method: 'POST',
      headers: {
        'x-goog-api-key': this.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      logger.warn('AI provider error', { status: res.status, body: text.slice(0, 300) });
      throw serviceUnavailable('AI provider returned an error', { status: res.status });
    }
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
      error?: { message?: string };
    };
    if (data.error?.message) {
      throw serviceUnavailable(data.error.message);
    }
    // A response may span several parts; thinking parts (thought === true) are
    // not the answer, so join only the real text parts.
    const parts = data.candidates?.[0]?.content?.parts ?? [];
    return parts
      .filter((part) => part.thought !== true && typeof part.text === 'string')
      .map((part) => part.text)
      .join('')
      .trim();
  }

  async chat(turns: ChatTurn[]): Promise<AiChatResult> {
    const contents = turns.map((t) => {
      const parts: Record<string, unknown>[] = [];
      // Images reach the model before the text so vision grounding happens first.
      for (const image of t.images ?? []) {
        parts.push({ inline_data: { mime_type: image.mimeType, data: image.dataBase64 } });
      }
      if (t.content) parts.push({ text: t.content });
      if (parts.length === 0) parts.push({ text: '' });
      return { role: t.role === 'assistant' ? 'model' : 'user', parts };
    });
    // Vision (image) turns must use the vision-capable model.
    const hasImages = turns.some((t) => (t.images?.length ?? 0) > 0);
    const model = hasImages ? env.aiVisionModel : env.aiModel;
    const body = {
      systemInstruction: { parts: [{ text: MEDA_AI_SYSTEM_PROMPT }] },
      contents,
      // Snappy, bounded output: low temperature for factual answers and a hard
      // cap so long generations cannot stall the chat.
      generationConfig: { temperature: 0.3, maxOutputTokens: 2048, topP: 0.9 },
    };
    const content = await this.call(body, model);
    const lastUser = [...turns].reverse().find((t) => t.role === 'user')?.content ?? '';
    return { content, safety: buildSafetyMeta(`${lastUser} ${content}`), provider: this.name, model };
  }

  async vision(prompt: string, imageBase64: string, mimeType: string): Promise<AiVisionResult> {
    const body = {
      systemInstruction: { parts: [{ text: MEDA_AI_SYSTEM_PROMPT }] },
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            { inline_data: { mime_type: mimeType, data: imageBase64 } },
          ],
        },
      ],
      generationConfig: { temperature: 0.2 },
    };
    const content = await this.call(body, env.aiVisionModel);
    return { content, provider: this.name, model: env.aiVisionModel };
  }

  async extractPrescription(imageBase64: string, mimeType: string): Promise<PrescriptionDraft> {
    const prompt = `Extract the prescription from this image. Respond ONLY with JSON of the form:
{"rawText": string, "medicines": [{"medicineName": string|null, "strength": string|null, "instructions": string|null, "frequency": string|null, "duration": string|null, "confidence": number, "uncertain": boolean}], "doctorInstructions": string|null, "confidence": number}
Where confidence is 0-1. Mark any field you cannot read clearly as null with "uncertain": true. NEVER guess medicine names or doses.`;
    const result = await this.vision(prompt, imageBase64, mimeType);
    try {
      const jsonText = result.content.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(jsonText) as Omit<PrescriptionDraft, 'ocrProvider'>;
      return { ...parsed, ocrProvider: `${this.name}:${result.model}` };
    } catch {
      return {
        rawText: result.content,
        medicines: [],
        doctorInstructions: null,
        ocrProvider: `${this.name}:${result.model}`,
        confidence: 0,
        notice: 'The document text could not be parsed into structured fields. Please verify the raw text.',
      };
    }
  }

  async explainMedicine(query: string, imageBase64?: string, mimeType?: string): Promise<MedicineInfo> {
    let visionText = '';
    if (imageBase64 && mimeType) {
      const vision = await this.vision(
        'Identify the medicine in this image. If you cannot identify it with high confidence, say so explicitly. Do not guess.',
        imageBase64,
        mimeType,
      );
      visionText = vision.content;
    }
    const prompt = `Provide general information about the medicine "${query}". Respond ONLY with JSON:
{"genericName": string|null, "brandNames": string[], "commonUse": string|null, "strength": string|null, "commonSideEffects": string[], "precautions": string[], "storage": string|null, "interactions": string[], "confidence": number, "uncertain": boolean}
Never invent information. If unsure, set uncertain true and leave fields null/empty.`;
    const result = await this.chat([{ role: 'user', content: `${prompt}\n\nImage context: ${visionText}` }]);
    try {
      const jsonText = result.content.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(jsonText) as Omit<MedicineInfo, 'query' | 'source'>;
      return { ...parsed, query, source: `${this.name}:${env.aiModel}` };
    } catch {
      return {
        query,
        genericName: null,
        brandNames: [],
        commonUse: result.content,
        strength: null,
        commonSideEffects: [],
        precautions: [],
        storage: null,
        interactions: [],
        source: `${this.name}:${env.aiModel}`,
        confidence: 0.2,
        uncertain: true,
      };
    }
  }
}

function buildProvider(): AiProvider {
  if (env.aiProvider === 'openai' && env.aiApiKey) return new OpenAiProvider(env.aiApiKey);
  if (env.aiProvider === 'gemini' && env.aiApiKey) return new GeminiProvider(env.aiApiKey);
  return new MockAiProvider();
}

export const aiProvider: AiProvider = buildProvider();
