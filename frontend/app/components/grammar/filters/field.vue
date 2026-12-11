<script setup lang="ts">
type FilterOption = {
  value: string
  label: string
  disabled?: boolean
}

defineProps<{
  id: string
  label: string
  modelValue: string
  options: FilterOption[]
  emptyOptionLabel: string
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()
</script>

<template>
  <div :class="$style.Field">
    <label
      :for="id"
      :class="$style.label"
    >
      {{ label }}
    </label>
    <UiSelect
      :id="id"
      :model-value="modelValue"
      :options="options"
      :empty-option-label="emptyOptionLabel"
      :disabled="disabled"
      size="compact"
      @update:model-value="emit('update:modelValue', $event)"
    />
  </div>
</template>

<style lang="scss" module>
.Field {
  display: flex;
  flex-direction: column;
  gap: .4rem;
  min-width: 0;
}

.label {
  color: $color-text-secondary;
  font-size: 1.1rem;
  font-weight: 600;
  line-height: 1.3;
}
</style>
