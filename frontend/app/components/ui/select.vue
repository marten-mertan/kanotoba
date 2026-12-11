<script setup lang="ts">
type UiSelectOption = string | { value: string, label: string, disabled?: boolean }

type UiSelectSize = 'regular' | 'compact'

const props = withDefaults(defineProps<{
  modelValue: string
  options: UiSelectOption[]
  id?: string
  name?: string
  placeholder?: string
  emptyOptionLabel?: string
  disabled?: boolean
  size?: UiSelectSize
}>(), {
  placeholder: 'Please select an option',
  disabled: false,
  size: 'regular',
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
}>()

function getOptionValue(option: UiSelectOption): string {
  return typeof option === 'string' ? option : option.value
}

function getOptionLabel(option: UiSelectOption): string {
  return typeof option === 'string' ? option : option.label
}

function isOptionDisabled(option: UiSelectOption): boolean {
  return typeof option === 'string' ? false : option.disabled ?? false
}

const value = computed({
  get: () => props.modelValue,
  set: (val: string) => emit('update:modelValue', val),
})
</script>

<template>
  <div :class="$style.UiSelect">
    <select
      :id="id"
      v-model="value"
      :class="[$style.select, props.size === 'compact' && $style.compact]"
      :name="name"
      :disabled="disabled"
    >
      <option
        v-if="emptyOptionLabel"
        value=""
      >
        {{ emptyOptionLabel }}
      </option>
      <option
        v-else
        value=""
        disabled
        hidden
      >
        {{ props.placeholder }}
      </option>
      <option
        v-for="option in props.options"
        :key="getOptionValue(option)"
        :value="getOptionValue(option)"
        :disabled="isOptionDisabled(option)"
      >
        {{ getOptionLabel(option) }}
      </option>
    </select>

    <div
      :class="[$style.arrow, props.size === 'compact' && $style.compactArrow]"
      aria-hidden="true"
    >
      ▼
    </div>
  </div>
</template>

<style lang="scss" module>
.UiSelect {
  position: relative;
  width: 100%;
}

.select {
  width: 100%;
  padding: 1.4rem 4.2rem 1.4rem 1.8rem;
  background: $color-surface-muted;
  border: .1rem solid $color-border;
  border-radius: 1.2rem;
  color: $color-text-primary;
  font-size: 1.6rem;
  font-weight: 500;
  appearance: none;
  cursor: pointer;
  transition: all $default-transition;

  &:hover {
    border-color: $color-accent;
    background: $color-surface;
  }

  &:focus {
    border-color: $color-accent;
    outline: none;
  }

  &::-ms-expand {
    display: none;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: .6;
  }
}

.compact {
  padding: .9rem 3.2rem .9rem 1.2rem;
  border-radius: .8rem;
  font-size: 1.35rem;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.select:disabled + .arrow {
  opacity: .6;
}

.arrow {
  position: absolute;
  right: 1.8rem;
  top: 50%;
  transform: translateY(-48%);
  font-size: 1.1rem;
  color: $color-text-muted;
  pointer-events: none;
  transition: color $default-transition;

  .select:hover + &,
  .select:focus + & {
    color: $color-accent;
  }
}

.compactArrow {
  right: 1.2rem;
  font-size: .9rem;
}

.select option:disabled {
  color: $color-text-muted;
}
</style>
