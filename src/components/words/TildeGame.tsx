'use client';
import React from 'react';
import { Btn } from '@/components/ui/Btn';
import { ICONS } from '@/components/ui/Icons';
import { Feedback, GameHeader, RetryPill, useRound } from '@/components/games/GameBits';
import { DiffLine, ListenButtons, spoken, type WordPlayed } from '@/components/words/WordBits';
import { useSpeech } from '@/lib/speech';
import { SIBILANTS, allBlanksFilled, isWordRight, nextBlank, slotChar, slotsText, wordSlots, type Sibilant, type SlotAnswer } from '@/lib/wordMarks';
import { maskedHint, spellDiff, spellTips, type WordEntry } from '@/lib/words';

const EMPTY: SlotAnswer = { sib: {}, accent: {} };

/** "Accents and S, C, Z": the word comes without accents and with blanks for every s, c and z; the kid fills them in */
export default function TildeGame({ items, lang, wordLang, minimal, label, onFinish }: {
  items: WordEntry[];
  lang: string;
  wordLang: string;
  minimal: boolean;
  label?: string;
  onFinish: (played: WordPlayed[], stars: number, bestStreak: number) => void;
}) {
  const L = (en: string, es: string) => (lang === 'es' ? es : en);
  const answers = React.useRef<Record<number, string>>({});
  const round = useRound(items, (played, stars, best) => onFinish(played.map((p, i) => ({ ...p, answer: answers.current[i] })), stars, best));
  const { turn } = round;
  const speech = useSpeech(wordLang);
  const [ans, setAns] = React.useState<SlotAnswer>(EMPTY);
  const [active, setActive] = React.useState(-1);
  const [checked, setChecked] = React.useState(false);
  const [ok, setOk] = React.useState(false);
  const slots = React.useMemo(() => (turn ? wordSlots(turn.item.w) : []), [turn]);
  const blanks = slots.filter((s) => s.kind === 'sib').length;

  React.useEffect(() => {
    if (!turn) return;
    setActive(nextBlank(slots, EMPTY, 0));
    if (speech.state === 'ready') speech.say(spoken(turn.item));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round.pos, speech.state]);

  const pickLetter = (c: Sibilant) => {
    if (checked || active < 0) return;
    const next: SlotAnswer = { ...ans, sib: { ...ans.sib, [active]: c } };
    setAns(next);
    const n = nextBlank(slots, next, active + 1);
    setActive(n >= 0 ? n : active);
  };
  const toggleAccent = (i: number) => { if (!checked) setAns((a) => ({ ...a, accent: { ...a.accent, [i]: !a.accent[i] } })); };

  const ready = allBlanksFilled(slots, ans);
  const check = () => {
    if (!turn || checked || !ready) return;
    const built = slotsText(slots, ans);
    const right = isWordRight(turn.item.w, built);
    if (!turn.retry) answers.current[turn.id] = built;
    setOk(right);
    setChecked(true);
    round.record(right);
  };
  const next = () => { setAns(EMPTY); setChecked(false); setOk(false); round.advance(); };

  // s, c, z fill the blank; Enter checks and moves on
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || !turn) return;
      const k = e.key.toLowerCase();
      if (!checked && (SIBILANTS as string[]).includes(k)) pickLetter(k as Sibilant);
      else if (e.key === 'Enter' && (e.target as HTMLElement | null)?.tagName !== 'BUTTON') { e.preventDefault(); if (checked) next(); else check(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!turn) return null;
  const { item } = turn;
  const hint = maskedHint(item);
  const built = slotsText(slots, ans);
  const diff = checked && !ok ? spellDiff(item.w, built) : null;
  const tips = checked && !ok ? spellTips(item.w, built, lang) : [];
  // Letters grouped into words so a sentence wraps between words, not inside them
  const groups: Array<Array<{ i: number }>> = [[]];
  slots.forEach((s, i) => { if (s.ch === ' ') groups.push([]); else groups[groups.length - 1].push({ i }); });
  const big = 'clamp(30px, 7vw, 46px)';

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 18 }}>
      <GameHeader pos={round.pos} total={round.total} stars={round.stars} streak={round.streak} minimal={minimal} lang={lang} label={label} />

      <div key={round.pos} className={checked && !ok ? 'qk-card qk-shake' : 'qk-card qk-bounce-in'}
        style={{ padding: 'clamp(18px, 4vw, 28px)', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 16, justifyItems: 'center', borderColor: checked ? (ok ? 'var(--primary)' : 'var(--coral)') : 'var(--line)', boxShadow: checked ? `0 0 0 6px ${ok ? 'var(--primary-l)' : 'var(--coral-l)'}, var(--shadow)` : 'var(--shadow)', transition: 'box-shadow .25s ease' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, width: '100%' }}>
          <span className="qk-eyebrow">{L('Add the accent and the letters', 'Pon la tilde y las letras')}</span>
          {turn.retry && <RetryPill lang={lang} />}
        </div>
        {speech.state === 'ready' && <ListenButtons lang={lang} onSay={(slow) => speech.say(spoken(item), slow)} />}
        {hint && <div style={{ textAlign: 'center', fontSize: 15, color: 'var(--ink-2)', fontStyle: 'italic' }}>“{hint}”</div>}

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: '0.6em', rowGap: 10, fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: big }}>
          {groups.map((g, gi) => (
            <span key={gi} style={{ display: 'inline-flex', alignItems: 'flex-end' }}>
              {g.map(({ i }) => {
                const s = slots[i];
                const ch = slotChar(s, i, ans);
                if (s.kind === 'fixed') return <span key={i} style={{ padding: '0 1px' }}>{ch}</span>;
                const isSib = s.kind === 'sib';
                const on = isSib && active === i && !checked;
                const filled = !isSib || !!ans.sib[i];
                const accented = !isSib && !!ans.accent[i];
                return (
                  <button key={i} type="button" disabled={checked} onClick={() => (isSib ? setActive(i) : toggleAccent(i))}
                    aria-label={isSib ? L(`Blank: ${ans.sib[i] || 'empty'}`, `Espacio: ${ans.sib[i] || 'vacío'}`) : L(`${s.ch}: ${accented ? 'with' : 'without'} accent`, `${s.ch}: ${accented ? 'con' : 'sin'} tilde`)}
                    style={{
                      appearance: 'none', font: 'inherit', color: 'var(--ink)', cursor: checked ? 'default' : 'pointer', margin: '0 1px', padding: '0 4px', minWidth: isSib ? '0.9em' : 0, lineHeight: 1.25, borderRadius: 10,
                      borderWidth: isSib ? 2.5 : 2, borderStyle: isSib ? 'solid' : 'dashed',
                      borderColor: isSib ? (on ? 'var(--primary)' : filled ? 'var(--line)' : 'var(--ink-3)') : accented ? 'var(--honey)' : 'transparent',
                      background: isSib ? (on ? 'var(--primary-l)' : filled ? 'var(--surface-2)' : 'var(--surface)') : accented ? 'var(--honey-l)' : 'transparent',
                      boxShadow: on ? '0 0 0 4px var(--primary-l)' : undefined,
                      textDecoration: !isSib && !accented && !checked ? 'underline dotted var(--ink-3) 2px' : undefined, textUnderlineOffset: 6,
                    }}>{ch}</button>
                );
              })}
            </span>
          ))}
        </div>

        {!checked && (
          <div style={{ display: 'grid', gap: 12, justifyItems: 'center', width: '100%' }}>
            {blanks > 0 && (
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                {SIBILANTS.map((c) => (
                  <button key={c} type="button" onClick={() => pickLetter(c)} disabled={active < 0} className="qk-wiggle"
                    style={{ appearance: 'none', font: 'inherit', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 28, width: 72, height: 60, borderRadius: 18, cursor: 'pointer', border: '2.5px solid var(--honey)', background: 'var(--honey-l)', color: 'var(--ink)', boxShadow: '0 3px 0 color-mix(in srgb, var(--honey) 55%, transparent)' }}>{c.toUpperCase()}</button>
                ))}
              </div>
            )}
            <div style={{ fontSize: 13, color: 'var(--ink-3)', textAlign: 'center', maxWidth: 440 }}>
              {blanks > 0 ? L('Tap a blank, then S, C or Z. ', 'Toca un espacio y luego S, C o Z. ') : ''}
              {L('Tap a vowel to add or remove its accent.', 'Toca una vocal para ponerle o quitarle la tilde.')}
            </div>
          </div>
        )}
      </div>

      {checked && (
        <Feedback ok={ok} lang={lang}>
          {diff && (
            <div style={{ display: 'grid', gap: 6, fontSize: 18 }}>
              <div><span style={{ fontSize: 13, fontWeight: 600, marginRight: 8 }}>{L('You wrote:', 'Escribiste:')}</span><DiffLine tokens={diff.got} sep={diff.sep} tone="wrong" /></div>
              <div><span style={{ fontSize: 13, fontWeight: 600, marginRight: 8 }}>{L("It's spelled:", 'Se escribe:')}</span><DiffLine tokens={diff.want} sep={diff.sep} tone="right" /></div>
              {tips.map((t) => <div key={t} style={{ fontSize: 14 }}>💡 {t}</div>)}
            </div>
          )}
        </Feedback>
      )}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        {!checked
          ? <Btn kind="primary" icon={ICONS.check} disabled={!ready} onClick={check} style={{ opacity: ready ? 1 : 0.5 }}>{L('Check', 'Revisar')}</Btn>
          : <Btn kind="primary" iconRight={ICONS.next} onClick={next}>{round.pos + 1 >= round.total ? L('See results', 'Ver resultados') : L('Next word', 'Siguiente')}</Btn>}
      </div>
    </div>
  );
}
