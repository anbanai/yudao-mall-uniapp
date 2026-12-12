<template>
  <view class="content-container">
    <text
      v-for="(part, index) in formattedContent"
      :key="index"
      @click="handleClick(part)"
      :class="{ 'highlight-number': part.isNumber, 'phone-number': part.isPhone }"
    >
      {{ part.text }}</text
    >
  </view>
</template>

<script>
  export default {
    name: 'HighlightNumber',
    props: {
      content: {
        type: String,
        required: true,
      },
    },
    computed: {
      formattedContent() {
        return (this.content || '')
          .split(/(\d+)/)
          .filter(Boolean)
          .map((text) => ({
            text,
            isNumber: /^\d+$/.test(text),
            isPhone: /^1[3-9]\d{9}$/.test(text),
          }));
      },
    },
    methods: {
      handleClick(part) {
        if (part.isPhone) {
          this.$emit('phone-click', { phoneNumber: part.text });
        } else if (part.isNumber) {
          this.$emit('number-click', { number: part.text });
        }
      },
    },
  };
</script>

<style scoped>
  .highlight-number {
    color: #ff5722;
    font-weight: bold;
  }

  .phone-number {
    color: #007aff;
    text-decoration: underline;
  }
</style>
