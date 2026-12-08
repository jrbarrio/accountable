import { Select as Base } from '@base-ui/react/select'
import { Check, ChevronDown } from 'lucide-react'

import styles from './Picker.module.css'

type Props<T extends string> = {
  value: T
  options: readonly { id: T; name: string }[]
  onChange: (value: T) => void
  id?: string
}

/** A short fixed list, such as stages. For long lists that need searching, use Picker. */
export function Select<T extends string>({ value, options, onChange, ...control }: Props<T>) {
  return (
    <Base.Root
      items={options.map((option) => ({ value: option.id, label: option.name }))}
      value={value}
      onValueChange={(next) => next !== null && onChange(next as T)}
    >
      <Base.Trigger className={styles.trigger} {...control}>
        <Base.Value />
        <Base.Icon className={styles.icon}>
          <ChevronDown size={16} />
        </Base.Icon>
      </Base.Trigger>
      <Base.Portal>
        <Base.Positioner className={styles.positioner} sideOffset={4} alignItemWithTrigger={false}>
          <Base.Popup className={styles.popup}>
            <Base.List>
              {options.map((option) => (
                <Base.Item key={option.id} value={option.id} className={styles.item}>
                  <Base.ItemText>{option.name}</Base.ItemText>
                  <Base.ItemIndicator>
                    <Check size={16} />
                  </Base.ItemIndicator>
                </Base.Item>
              ))}
            </Base.List>
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  )
}
