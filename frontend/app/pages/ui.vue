<script setup lang="ts">
const inputValue = ref('')
const selectValue = ref('')
const inputSliderValue = ref(50)
</script>

<template>
  <div :class="[$style.UiPage, 'page']">
    <UiContainer :class="$style.content">
      <UiButton
        size="small"
      >
        Test Button
      </UiButton>
      <UiButton>
        Test Button
      </UiButton>
      <UiButton
        size="large"
      >
        Test Button
      </UiButton>
      <UiButton
        variant="secondary"
      >
        Test Button
      </UiButton>
      <UiButton
        variant="danger"
      >
        Test Button
      </UiButton>
      <UiButton
        variant="outline"
      >
        Test Button
      </UiButton>
      <UiButton
        variant="primary"
        raised
      >
        Test Button
      </UiButton>
      <UiButton
        variant="secondary"
        raised
      >
        Test Button
      </UiButton>
      <UiInput
        v-model="inputValue"
        placeholder="Test Input"
      />
      <UiSelect
        v-model="selectValue"
        :options="['Option 1', 'Option 2', 'Option 3']"
        placeholder="Test Select"
      />
      <UiInputSlider
        v-model="inputSliderValue"
        :min="0"
        :max="100"
        label="Test Slider"
      />
      <UiTag size="medium">
        Test Tag
      </UiTag>
      <UiTag size="small">
        Test Tag
      </UiTag>
    </UiContainer>
  </div>
</template>

<style lang="scss" module>
.UiPage {
  //
}

.content {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2.4rem;
}
</style>
