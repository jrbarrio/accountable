import { Combobox } from '@base-ui/react/combobox'
import { ChevronDown, Plus } from 'lucide-react'
import { useRef } from 'react'

import styles from './Picker.module.css'

export type Option = { id: number; label: string }

const ADD = -1

type Props = {
  options: Option[]
  value: number | null
  onChange: (id: number | null) => void
  /** Offers "Add …" at the end of the list, passing on whatever was typed */
  add?: { label: string; onAdd: (typed: string) => void }
  disabled?: boolean
  placeholder?: string
  id?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

/** A searchable list of records. */
export function Picker({ options, value, onChange, add, disabled, placeholder, ...control }: Props) {
  const typed = useRef('')
  const items = add ? [...options, { id: ADD, label: add.label }] : options
  const selected = options.find((option) => option.id === value) ?? null

  return (
    <Combobox.Root
      items={items}
      value={selected}
      disabled={disabled}
      itemToStringLabel={(option: Option) => option.label}
      isItemEqualToValue={(a: Option, b: Option) => a.id === b.id}
      filter={(option: Option, query: string) =>
        option.id === ADD || option.label.toLocaleLowerCase().includes(query.toLocaleLowerCase())
      }
      onInputValueChange={(text, details) => {
        // Escape with the list closed would empty the field. It is left for the dialog to close on.
        if (details.reason === 'escape-key') details.cancel()
        else if (details.reason === 'input-change') typed.current = text
      }}
      onValueChange={(option: Option | null, details) => {
        if (details.reason === 'escape-key') {
          details.cancel()
          details.allowPropagation()
          return
        }
        const name = typed.current.trim()
        typed.current = ''
        if (option?.id === ADD) add?.onAdd(name)
        else onChange(option?.id ?? null)
      }}
    >
      <div className={styles.inputGroup}>
        <Combobox.Input placeholder={placeholder} autoComplete="off" {...control} />
        <Combobox.Trigger className={styles.open} aria-label="Show the list">
          <ChevronDown size={16} />
        </Combobox.Trigger>
      </div>
      <Combobox.Portal>
        <Combobox.Positioner className={styles.positioner} sideOffset={4}>
          <Combobox.Popup className={styles.popup}>
            <Combobox.Empty>
              <p className={styles.empty}>No matches</p>
            </Combobox.Empty>
            <Combobox.List className={styles.list}>
              {(option: Option) => (
                <Combobox.Item
                  key={option.id}
                  value={option}
                  className={option.id === ADD ? `${styles.item} ${styles.add}` : styles.item}
                >
                  {option.id === ADD && <Plus size={16} />}
                  {option.label}
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}
