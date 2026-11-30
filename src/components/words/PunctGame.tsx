'use client';
import React from 'react';
import { Btn } from '@/components/ui/Btn';
import { ICONS } from '@/components/ui/Icons';
import { Feedback, GameHeader, RetryPill, useRound } from '@/components/games/GameBits';
import { ListenButtons, type WordPlayed } from '@/components/words/WordBits';
import { useSpeech } from '@/lib/speech';
import {
  AFTER_MARKS, BEFORE_MARKS, MARK_LABELS, bareWord, blankMarks, checkParagraph, markedWord, parseParagraph,
  type MarkKind, type PunctItem, type WordMarks,
} from '@/lib/wordMarks';

const KINDS: MarkKind[] = ['caps', 'accents', 'signs', 'paragraphs'];
const VOWEL = /^[aeiou]$/i;

/**
 * "Fix the paragraph": a paragraph that uses the word comes with no accents, capitals or punctuation. The kid taps
 * a word and gives it its accent, capital, signs and, when it ends a paragraph, a punto y aparte.
 */
export default function PunctGame({ items, lang, wordLang, minimal, label, onFinish }: {
  items: PunctItem[];
  lang: string;
  wordLang: string;
  minimal: boolean;
  label?: string;
  onFinish: (played: WordPlayed<PunctItem>[], stars: number, bestStreak: number) => void;
}) {
  const L = (en: string, es: string) => (lang === 'es' ? es : en);
  const answers = React.useRef<Record<number, string>>({});
  const round = useRound(items, (played, stars, best) => onFinish(played.map((p, i) => ({ ...p, answer: answers.current[i] })), stars, best));
  const { turn } = round;
  const speech = useSpeech(wordLang);
  const [marks, setMarks] = React.useState<Record<number, WordMarks>>({});
  const [sel, setSel] = React.useState(0);
  const [checked, setChecked] = React.useState(false);
  const words = React.useMemo(() => (turn ? parseParagraph(turn.item.text) : []), [turn]);
  const check = React.useMemo(() => (checked ? checkParagraph(words, words.map((_, i) => marks[i] || blankMarks())) : null), [checked, words, marks]);
  const mark = (i: number): WordMarks => marks[i] || blankMarks();
  const patch = (i: number, p: Partial<WordMarks>) => { if (!checked) setMarks((m) => ({ ...m, [i]: { ...(m[i] || blankMarks()), ...p } })); };

  React.useEffect(() => { setSel(0); }, [round.pos]);

  if (!turn) return null;
  const { item } = turn;
  const ok = !!check && check.total === 0;
  const cur = words[sel];
  const m = mark(Math.min(sel, Math.max(0, words.length - 1)));
  const chars = cur ? Array.from(bareWord(cur.w)) : [];
  const touched = (i: number) => { const x = mark(i); return x.cap || x.accent >= 0 || !!x.before || !!x.after || x.br; };

  const verify = () => {
    if (checked || !words.length) return;
    const res = checkParagraph(words, words.map((_, i) => mark(i)));
    const summary = KINDS.filter((k) => res.counts[k] > 0).map((k) => `${res.counts[k]} ${(lang === 'es' ? MARK_LABELS[k].es : MARK_LABELS[k].en).toLowerCase()}`).join(', ');
    if (!turn.retry) answers.current[turn.id] = summary;
    setChecked(true);
    round.record(res.total === 0);
  };
  const next = () => { setMarks({}); setChecked(false); round.advance(); };

  const pill = (on: boolean): React.CSSProperties => ({
    appearance: 'none', font: 'inherit', fontWeight: 700, fontSize: 18, minWidth: 44, height: 44, padding: '0 12px', borderRadius: 12, cursor: 'pointer',
    border: '2px solid ' + (on ? 'var(--primary)' : 'var(--line)'), background: on ? 'var(--primary-l)' : 'var(--surface)', color: 'var(--ink)', boxShadow: on ? 'none' : '0 2px 0 var(--line)',
  });
  const group = (title: string, children: React.ReactNode) => (
    <div style={{ display: 'grid', gap: 6, alignContent: 'start' }}>
      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: '.04em' }}>{title}</span>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{children}</div>
    </div>
  );

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 18 }}>
      <GameHeader pos={round.pos} total={round.total} stars={round.stars} streak={round.streak} minimal={minimal} lang={lang} label={label} />

      <div key={round.pos} className={checked && !ok ? 'qk-card qk-shake' : 'qk-card qk-bounce-in'}
        style={{ padding: 'clamp(16px, 4vw, 26px)', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 14, borderColor: checked ? (ok ? 'var(--primary)' : 'var(--coral)') : 'var(--line)', boxShadow: checked ? `0 0 0 6px ${ok ? 'var(--primary-l)' : 'var(--coral-l)'}, var(--shadow)` : 'var(--shadow)', transition: 'box-shadow .25s ease' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="qk-eyebrow">{L('Fix the paragraph', 'Completa el párrafo')}</span>
          <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
            <span style={{ padding: '2px 10px', borderRadius: 999, background: 'var(--berry-l)', fontSize: 13, fontWeight: 700 }}>{L('Word:', 'Palabra:')} {item.w}</span>
            {turn.retry && <RetryPill lang={lang} />}
          </span>
        </div>
        {!checked && <div style={{ fontSize: 14, color: 'var(--ink-2)' }}>{L('This text lost its accents, capital letters and punctuation. Tap each word to fix it.', 'Este texto perdió las tildes, las mayúsculas y los signos. Toca cada palabra para arreglarla.')}</div>}
        {speech.state === 'ready' && !checked && <div><ListenButtons lang={lang} onSay={(slow) => speech.say(item.text, slow)} /></div>}

        {/* the paragraph */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 4px', alignItems: 'baseline', padding: 12, borderRadius: 16, background: 'var(--surface-2)', fontFamily: 'var(--font-display)', fontSize: 'clamp(17px, 2.6vw, 21px)', lineHeight: 1.5 }}>
          {words.map((w, i) => {
            const x = mark(i);
            const shown = checked ? w.before + w.w + w.after : x.before + markedWord(w.w, x) + x.after;
            const bad = !!check && check.wrong[i].length > 0;
            const here = !checked && i === sel;
            return (
              <React.Fragment key={i}>
                <button type="button" onClick={() => setSel(i)} disabled={checked} aria-label={shown} aria-current={here || undefined}
                  title={bad ? check!.wrong[i].map((k) => (lang === 'es' ? MARK_LABELS[k].es : MARK_LABELS[k].en)).join(', ') : undefined}
                  style={{
                    appearance: 'none', font: 'inherit', color: 'var(--ink)', cursor: checked ? 'default' : 'pointer', padding: '1px 6px', borderRadius: 8,
                    border: '2px solid ' + (here ? 'var(--primary)' : bad ? 'var(--coral)' : 'transparent'),
                    background: here ? 'var(--primary-l)' : bad ? 'var(--coral-l)' : !checked && touched(i) ? 'var(--surface)' : 'transparent',
                    fontWeight: bad ? 700 : 500,
                  }}>{shown}</button>
                {(checked ? w.br : x.br) && <span aria-hidden style={{ flexBasis: '100%', height: 8, color: 'var(--ink-3)', fontSize: 12, lineHeight: '8px' }}>↵</span>}
              </React.Fragment>
            );
          })}
        </div>

        {/* the tools for the word picked */}
        {!checked && cur && (
          <div style={{ display: 'grid', gap: 12, padding: 14, borderRadius: 16, border: '2px solid var(--line)', background: 'var(--surface)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <button type="button" style={pill(false)} disabled={sel === 0} onClick={() => setSel(sel - 1)} aria-label={L('Previous word', 'Palabra anterior')}>◀</button>
              <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 22, textAlign: 'center', overflowWrap: 'anywhere' }}>
                {m.before}{markedWord(cur.w, m)}{m.after}
                <span style={{ marginLeft: 8, fontSize: 12, fontWeight: 600, color: 'var(--ink-3)' }}>{sel + 1}/{words.length}</span>
              </span>
              <button type="button" style={pill(false)} disabled={sel >= words.length - 1} onClick={() => setSel(sel + 1)} aria-label={L('Next word', 'Palabra siguiente')}>▶</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 14 }}>
              {group(L('Capital', 'Mayúscula'), <button type="button" style={pill(m.cap)} aria-pressed={m.cap} onClick={() => patch(sel, { cap: !m.cap })}>Aa</button>)}
              {group(L('Accent: tap the vowel', 'Tilde: toca la vocal'), chars.map((c, ci) => (VOWEL.test(c)
                ? <button key={ci} type="button" style={pill(m.accent === ci)} aria-pressed={m.accent === ci} onClick={() => patch(sel, { accent: m.accent === ci ? -1 : ci })}>{m.accent === ci ? markedWord(cur.w, { ...blankMarks(), accent: ci })[ci] : c}</button>
                : <span key={ci} style={{ minWidth: 14, height: 44, display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 18, color: 'var(--ink-3)' }}>{c}</span>)))}
              {group(L('Sign before', 'Signo antes'), BEFORE_MARKS.map((b) => <button key={b} type="button" style={pill(m.before === b)} aria-pressed={m.before === b} onClick={() => patch(sel, { before: m.before === b ? '' : b })}>{b}</button>))}
              {group(L('Sign after', 'Signo después'), AFTER_MARKS.map((a) => <button key={a} type="button" style={pill(m.after === a)} aria-pressed={m.after === a} onClick={() => patch(sel, { after: m.after === a ? '' : a })}>{a}</button>))}
              {group(L('New paragraph', 'Punto y aparte'), <button type="button" style={pill(m.br)} aria-pressed={m.br} onClick={() => patch(sel, { br: !m.br })}>↵ {L('Ends here', 'Termina aquí')}</button>)}
            </div>
          </div>
        )}
      </div>

      {check && (
        <Feedback ok={ok} lang={lang}>
          {!ok && (
            <div style={{ display: 'grid', gap: 6 }}>
              <span>{L('The paragraph is written right here, with the words you missed marked.', 'Así se escribe el párrafo, con las palabras que fallaste marcadas.')}</span>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {KINDS.filter((k) => check.counts[k] > 0).map((k) => (
                  <span key={k} style={{ padding: '2px 10px', borderRadius: 999, background: 'var(--surface)', fontSize: 13 }}>{MARK_LABELS[k].emoji} {lang === 'es' ? MARK_LABELS[k].es : MARK_LABELS[k].en}: {check.counts[k]}</span>
                ))}
              </div>
            </div>
          )}
        </Feedback>
      )}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        {!checked
          ? <Btn kind="primary" icon={ICONS.check} onClick={verify}>{L('Check', 'Revisar')}</Btn>
          : <Btn kind="primary" iconRight={ICONS.next} onClick={next}>{round.pos + 1 >= round.total ? L('See results', 'Ver resultados') : L('Next paragraph', 'Siguiente párrafo')}</Btn>}
      </div>
    </div>
  );
}
