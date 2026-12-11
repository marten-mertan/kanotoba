<script setup lang="ts">
type UiInputSize = 'regular' | 'compact'

const props = withDefaults(defineProps<{
  modelValue: string
  id?: string
  name?: string
  type?: 'text' | 'search'
  maxLength?: number
  placeholder?: string
  ariaLabel?: string
  disabled?: boolean
  size?: UiInputSize
}>(), {
  type: 'text',
  placeholder: 'Please enter text',
  disabled: false,
  size: 'regular',
})

const emit = defineEmits<{
  (event: 'update:modelValue' | 'composition-end', value: string): void
  (event: 'composition-start'): void
}>()

let isComposing = false

function handleInput(event: Event): void {
  if (isComposing) {
    return
  }

  const target = event.target

  if (target instanceof HTMLInputElement) {
    emit('update:modelValue', target.value)
  }
}

function handleCompositionStart(): void {
  isComposing = true
  emit('composition-start')
}

function handleCompositionEnd(event: CompositionEvent): void {
  isComposing = false
  const target = event.target

  if (target instanceof HTMLInputElement) {
    emit('update:modelValue', target.value)
    emit('composition-end', target.value)
  }
}
</script>

<template>
  <div :class="$style.UiInput">
    <input
      :id="props.id"
      :value="props.modelValue"
      :class="[$style.input, props.size === 'compact' && $style.compact]"
      :name="props.name"
      :type="props.type"
      :maxlength="props.maxLength"
      :placeholder="props.placeholder"
      :aria-label="props.ariaLabel"
      :disabled="props.disabled"
      @input="handleInput"
      @compositionstart="handleCompositionStart"
      @compositionend="handleCompositionEnd"
    >
  </div>
</template>

<style lang="scss" module>
.UiInput {
  min-width: 0;
}

.input {
  width: 100%;
  padding: 1.4rem 1.8rem;
  background: $color-surface;
  border: .1rem solid $color-border;
  border-radius: 1.4rem;
  color: $color-text-primary;
  font-size: 1.6rem;
  outline: none;
  transition: all $default-transition;

  &:focus {
    border-color: $color-accent;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: .6;
  }

  &::placeholder {
    color: $color-text-muted;
  }
}

.compact {
  padding: .9rem 1.2rem;
  border-radius: .8rem;
  font-size: 1.4rem;
  line-height: 1.4;
}
</style>
