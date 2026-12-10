'use client';

import { useActionState, useState } from 'react';
import { login, type LoginState } from './actions';
import Masthead from '../Masthead';
import type { UiChoice } from '@/lib/uiChoice';

const LOOKS = [
  { id: 'orbit', name: 'Orbit', what: 'Everything: every app, the orb, desktops and code.' },
  { id: 'simple', name: 'Simple', what: 'Make, Lab, AI Center and Gallery. Light and quick on a phone.' },
  { id: 'open', name: 'Open Studio', what: 'The open-source picture and video studio, on your AI machine.' },
] as const;

export default function LoginForm({ needsCode, next = '/', ui = 'orbit' }: { needsCode: boolean; next?: string; ui?: UiChoice }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const [look, setLook] = useState<UiChoice>(ui);

  return (
    <form action={action} className="card login">
      <input type="hidden" name="next" value={next} />
      <Masthead section="Sign in" title="Welcome back." standfirst="Your machines, your AI and your desktops, in one place." />

      <label>
        Username
        <input
          name="username"
          autoComplete="username"
          required
          autoFocus
          defaultValue={state.username}
          key={state.username}
        />
      </label>
      <label>
        Password
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      {needsCode && (
        <label>
          Authenticator code
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,7}"
            placeholder="123 456"
            required
          />
        </label>
      )}

      <fieldset className="login-looks">
        <legend>Open</legend>
        {LOOKS.map((l) => (
          <label key={l.id} className="login-look" data-on={look === l.id}>
            <input type="radio" name="ui" value={l.id} checked={look === l.id} onChange={() => setLook(l.id)} />
            <span className="login-look-name">{l.name}</span>
            <span className="login-look-what">{l.what}</span>
          </label>
        ))}
      </fieldset>

      {state.error && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending}>
        {pending ? 'Signing in…' : `Sign in to ${LOOKS.find((l) => l.id === look)?.name ?? 'Orbit'}`}
      </button>
    </form>
  );
}
