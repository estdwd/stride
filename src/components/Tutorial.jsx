import { useState } from 'react';
import Mascot from './Mascot';
import { useBuddy } from '../lib/buddy';

/* First-run tutorial. There was none in the app before v17.29, so new users
   landed on Home with no explanation. Shown once per account (keyed by uid,
   see App.jsx), short, and the Buddy gets his own steps. Replay: Profile. */
const STEPS = [
  { mood: 'happy', title: 'Meet your Stride Buddy',
    body: 'This is your Buddy. He lives on Home, in your Profile and in the AI tutor, and he is happy to see you every time you open Stride.' },
  { mood: 'proud', title: 'Your day, already planned',
    body: 'Every day you get 3 plans and 5 long notes for your subjects — no setup. Stats lives in the big dock below whenever you want scores and weak areas.' },
  { mood: 'focus', title: 'The plus button is Practice',
    body: 'The big dock takes you Home, Notes, News and Stats. Your profile is the avatar button at the top of Home. The orange plus beside the dock is Practice — tap it whenever you want questions.' },
  { mood: 'happy', title: 'Make him yours',
    body: 'Change your Buddy\u2019s colour in Profile \u2192 Buddy Customisations. Tap him and he reacts — and his mood follows your streak and scores, so keep that streak alive.' },
  { mood: 'surprised', title: 'Two Buddy secrets',
    body: 'Stuck on a question? Tap it 5 times and he will offer help for 500 Stride Points. And if you hold the plus button for 6 seconds… well, try it and see.' }
];

export default function Tutorial({ uid, onDone }) {
  const [i, setI] = useState(0);
  const buddy = useBuddy(uid);
  const step = STEPS[i], last = i === STEPS.length - 1;
  return (
    <div className="tut-wrap" role="dialog" aria-modal="true" aria-label="Stride tutorial">
      <div className="tut-card">
        <button type="button" className="tut-skip" onClick={onDone}>Skip</button>
        <div className="tut-buddy" key={i}><Mascot colour={buddy.colour} size={104} mood={step.mood} interactive enter="soft" /></div>
        <h2>{step.title}</h2>
        <p>{step.body}</p>
        <div className="tut-dots" aria-hidden="true">{STEPS.map((_, n) => <span key={n} className={n === i ? 'on' : ''} />)}</div>
        <div className="tut-actions">
          {i > 0 && <button type="button" className="tut-back" onClick={() => setI(i - 1)}>Back</button>}
          <button type="button" className="tut-next" onClick={() => last ? onDone() : setI(i + 1)}>{last ? 'Start studying' : 'Next'}</button>
        </div>
      </div>
    </div>
  );
}
