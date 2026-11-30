import { NextRequest, NextResponse } from 'next/server';
import { generateParagraphs } from '@/lib/openai';
import { contentLang } from '@/lib/languages';
import { MAX_PUNCT_WORDS, parseParagraph, paragraphText, usesEntry } from '@/lib/wordMarks';

export const maxDuration = 60;

/**
 * A paragraph for each word of a "fix the paragraph" round: { words: [{ w, hint? }], grade, lang } →
 * { texts: (string | null)[] }, one per word in order. A text is kept only when it uses its word exactly and has
 * enough words; one that does not is asked for once more, and left null if it is still not right.
 */
export async function POST(req: NextRequest) {
  try {
    const { words, grade, lang } = await req.json();
    if (!Array.isArray(words) || !words.length || !grade) return NextResponse.json({ error: 'Missing words or grade' }, { status: 400 });
    const entries = words.slice(0, MAX_PUNCT_WORDS).map((x: { w?: unknown; hint?: unknown }) => ({
      w: typeof x?.w === 'string' ? x.w.trim().slice(0, 120) : '',
      hint: typeof x?.hint === 'string' && x.hint.trim() ? x.hint.trim().slice(0, 200) : undefined,
    }));
    if (entries.some((e) => !e.w)) return NextResponse.json({ error: 'Bad word' }, { status: 400 });

    const lng = contentLang(lang);
    const texts: Array<string | null> = entries.map(() => null);
    for (let attempt = 0; attempt < 2; attempt++) {
      const todo = entries.map((e, i) => ({ e, i })).filter(({ i }) => texts[i] == null);
      if (!todo.length) break;
      const made = await generateParagraphs(todo.map((t) => t.e), String(grade), lng);
      made.forEach((text, k) => {
        if (!text) return;
        const { e, i } = todo[k];
        const words = parseParagraph(text);
        if (words.length >= 15 && usesEntry(e, text)) texts[i] = paragraphText(words);
      });
    }
    return NextResponse.json({ texts });
  } catch (err) {
    console.error('Paragraph generation error:', err);
    return NextResponse.json({ error: 'Generation failed' }, { status: 500 });
  }
}
