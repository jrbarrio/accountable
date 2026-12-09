import { useEffect, useRef, useState, type BaseSyntheticEvent, type KeyboardEvent } from 'react'
import { useForm, useWatch } from 'react-hook-form'

import { api } from '../../shared/client'
import { atMost, Field, Form, FormActions, formStyles, yearError } from '../../shared/Form'
import { addDays, toLocalInput, today } from '../../shared/format'
import { useSave } from '../api'
import { LONG_TEXT, type Activity, type ActivityInput, type LoggedType } from '../types'
import styles from './Activities.module.css'
import { ACTIVITY_TYPES } from './kinds'

type Props = {
  /** For a new activity: what it is about */
  parent?: { contact_id: number } | { deal_id: number }
  activity?: Activity
  /** Put the cursor in the description, for someone arriving to log something */
  focus?: boolean
  onDone?: () => void
}

type Values = { type: LoggedType; description: string; when: string; follow_up_date: string }

const SHORTCUTS = [
  ['Tomorrow', 1],
  ['In 3 days', 3],
  ['Next week', 7],
] as const

function startingValues(activity?: Activity, type: LoggedType = 'call'): Values {
  return {
    type: activity && activity.type !== 'stage' ? activity.type : type,
    description: activity?.description ?? '',
    when: toLocalInput(activity ? new Date(activity.happened_at) : new Date()),
    follow_up_date: activity?.follow_up_date ?? '',
  }
}

/** Logs a call, note or email, or edits one. Ctrl+Enter (Cmd+Enter on a Mac) saves. */
export function ActivityForm({ parent, activity, focus, onDone }: Props) {
  const {
    register,
    handleSubmit,
    reset,
    resetField,
    setValue,
    setFocus,
    getValues,
    getFieldState,
    control,
    formState,
  } = useForm<Values>({ defaultValues: startingValues(activity) })
  const [logged, setLogged] = useState(0)
  // Read while rendering: the form library only tracks the state that rendering asks for
  const timeChanged = !!formState.dirtyFields.when
  const type = useWatch({ control, name: 'type' })
  const followUp = useWatch({ control, name: 'follow_up_date' })

  useEffect(() => {
    if (focus) setFocus('description')
  }, [focus, setFocus])

  // On a new activity, the time shown keeps up with the clock until someone changes it
  useEffect(() => {
    if (activity) return
    const clock = setInterval(() => {
      const now = toLocalInput(new Date())
      if (!getFieldState('when').isDirty && getValues('when') !== now) {
        resetField('when', { defaultValue: now })
      }
    }, 1000)
    return () => clearInterval(clock)
  }, [activity, getFieldState, getValues, resetField])

  const save = useSave((input: ActivityInput) =>
    activity ? api(`/activities/${activity.id}`, 'PUT', input) : api('/activities', 'POST', { ...input, ...parent }),
  )

  // Ctrl+Enter gets past the disabled button, and can repeat before the button is even disabled
  const sending = useRef(false)

  const send = (values: Values) => {
    if (sending.current) return
    sending.current = true
    // An untouched time means "now", however long the page has been open.
    const unchanged = activity ? activity.happened_at : new Date().toISOString()
    const when = timeChanged ? new Date(values.when).toISOString() : unchanged
    save.mutate(
      {
        type: values.type,
        description: values.description,
        happened_at: when,
        follow_up_date: values.follow_up_date || null,
      },
      {
        onSuccess: () => {
          if (!activity) {
            reset(startingValues(undefined, values.type))
            setLogged((count) => count + 1)
          }
          onDone?.()
        },
        onSettled: () => {
          sending.current = false
        },
      },
    )
  }

  // Only when the form is submitted does the form library call `send`, and so read the ref
  const submit = (event?: BaseSyntheticEvent) => handleSubmit(send)(event)

  const saveOnCtrlEnter = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      void submit()
    }
  }

  const label = `Log ${ACTIVITY_TYPES[type].name.toLowerCase()}`

  return (
    // Only catches the keys pressed in the controls inside, which are what take the keyboard
    <div role="presentation" onKeyDown={saveOnCtrlEnter}>
      <Form onSubmit={submit}>
        <fieldset className={styles.types}>
          <legend className="visually-hidden">Type</legend>
          {(['call', 'note', 'email'] as const).map((option) => (
            <label key={option}>
              <input type="radio" value={option} {...register('type')} />
              <span>{ACTIVITY_TYPES[option].name}</span>
            </label>
          ))}
        </fieldset>
        <Field label="What happened?" error={formState.errors.description?.message}>
          {(field) => (
            <textarea
              rows={3}
              {...field}
              {...register('description', {
                validate: (v) => !!v.trim() || 'Describe what happened.',
                ...atMost(LONG_TEXT),
              })}
            />
          )}
        </Field>
        <div className={styles.dates}>
          <Field label="When" error={formState.errors.when?.message}>
            {(field) => (
              <input
                type="datetime-local"
                className="num"
                {...field}
                {...register('when', {
                  validate: (v) => {
                    if (!v) return 'Choose a date and time.'
                    return (
                      yearError(v) ??
                      (!timeChanged || new Date(v).getTime() <= Date.now() + 60_000 || "This can't be in the future.")
                    )
                  },
                })}
              />
            )}
          </Field>
          <Field label="Follow up" error={formState.errors.follow_up_date?.message}>
            {(field) => (
              <div className={styles.followUp}>
                {SHORTCUTS.map(([name, days]) => {
                  const date = addDays(today(), days)
                  return (
                    <button
                      key={name}
                      type="button"
                      className={styles.shortcut}
                      aria-pressed={followUp === date}
                      onClick={() =>
                        setValue('follow_up_date', followUp === date ? '' : date, { shouldValidate: true })
                      }
                    >
                      {name}
                    </button>
                  )
                })}
                <input
                  type="date"
                  className="num"
                  {...field}
                  {...register('follow_up_date', {
                    validate: (v) => {
                      // A date with a part missing reads as empty, so only the input itself can tell
                      const input = document.getElementById(field.id) as HTMLInputElement
                      if (input.validity.badInput) return 'Enter the whole date, or clear it.'
                      return v ? yearError(v) : undefined
                    },
                  })}
                />
              </div>
            )}
          </Field>
        </div>
        {activity ? (
          <FormActions saving={save.isPending} onCancel={() => onDone?.()} error={save.error?.message} />
        ) : (
          <>
            {save.error && (
              <p role="alert" className={formStyles.refusal}>
                {save.error.message}
              </p>
            )}
            <div className={formStyles.actions}>
              <span className="visually-hidden" role="status">
                {logged > 0 && !formState.isDirty ? 'Saved to the timeline.' : ''}
              </span>
              <button type="submit" className="button" disabled={save.isPending}>
                {label}
              </button>
            </div>
          </>
        )}
      </Form>
    </div>
  )
}
