import { useState } from 'react'
import { useForm } from 'react-hook-form'

import { Field, Form, formStyles } from './Form'
import styles from './SignIn.module.css'
import { supabase } from './supabase'

type Values = { email: string; password: string }

/** What to say when Supabase doesn't sign someone in */
function explain(error: { code?: string; status?: number }) {
  if (error.code === 'invalid_credentials') return "That email and password don't match."
  if (error.status === 429) return 'Too many tries. Wait a minute, then try again.'
  return "Couldn't sign in. Check your connection, then try again."
}

/** Shown in place of every page while signed out. Signing in leaves the address as it was. */
export function SignIn({ ended }: { ended: boolean }) {
  const { register, handleSubmit, formState } = useForm<Values>({ defaultValues: { email: '', password: '' } })
  const [failure, setFailure] = useState('')

  const submit = handleSubmit(async ({ email, password }) => {
    setFailure('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) setFailure(explain(error))
  })

  return (
    <main className={styles.screen}>
      <h1>Accountable</h1>
      <section className={`panel ${styles.panel}`} aria-labelledby="sign-in">
        <h2 id="sign-in">Sign in</h2>
        {ended && (
          <p className={formStyles.refusal} role="status">
            Your sign-in has ended. Sign in again.
          </p>
        )}
        <Form onSubmit={submit}>
          <Field label="Email" error={formState.errors.email?.message}>
            {(field) => (
              <input
                type="email"
                autoComplete="username"
                {...field}
                {...register('email', { validate: (v) => !!v.trim() || 'Enter your email.' })}
              />
            )}
          </Field>
          <Field label="Password" error={formState.errors.password?.message}>
            {(field) => (
              <input
                type="password"
                autoComplete="current-password"
                {...field}
                {...register('password', { required: 'Enter your password.' })}
              />
            )}
          </Field>
          {failure && (
            <p className={formStyles.refusal} role="alert">
              {failure}
            </p>
          )}
          <div className={formStyles.actions}>
            <button type="submit" className="button" disabled={formState.isSubmitting}>
              Sign in
            </button>
          </div>
        </Form>
      </section>
      <p className="muted">No account? Ask whoever runs Accountable.</p>
    </main>
  )
}
