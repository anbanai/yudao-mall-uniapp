import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { parse } from 'vue/compiler-sfc';
import { compile, createSSRApp, defineComponent, h } from 'vue';
import { renderToString } from 'vue/server-renderer';

const cartSource = readFileSync(new URL('../pages/index/cart.vue', import.meta.url), 'utf8');
const userSource = readFileSync(new URL('../pages/index/user.vue', import.meta.url), 'utf8');
const cartTemplate = parse(cartSource).descriptor.template.content;
const userTemplate = parse(userSource).descriptor.template.content;
const emptyState = cartTemplate.match(/<s-empty\b[\s\S]*?\/>/)?.[0];
const couponShortcuts = userTemplate.match(
  /<view v-for="item in shortcutSections\.member"[\s\S]*?<text>\{\{ item\.title \}\}<\/text>\s*<\/view>/,
)?.[0];

assert.ok(emptyState, 'cart empty state exists');
assert.ok(couponShortcuts, 'member shortcuts exist');

function createApp(template, setup, components) {
  const app = createSSRApp({ setup, render: compile(template) });
  for (const [name, component] of Object.entries(components)) {
    app.component(name, component);
  }
  app.config.compilerOptions.isCustomElement = (tag) =>
    tag === 'view' || tag === 'image';
  return app;
}

const EmptyState = defineComponent({
  props: {
    actionText: String,
    actionUrl: String,
    showAction: Boolean,
    text: String,
  },
  setup(props) {
    return () =>
      h('section', [
        h('p', props.text),
        props.showAction
          ? h('button', { 'data-route': props.actionUrl }, props.actionText)
          : null,
      ]);
  },
});

test('empty cart renders a button routed to the mall home page', async () => {
  const app = createApp(
    emptyState,
    () => ({ state: { list: [] } }),
    { 's-empty': EmptyState },
  );
  const html = await renderToString(app);

  assert.match(html, /<button data-route="\/pages\/index\/index">去逛逛<\/button>/);
});

const CouponBadge = defineComponent({
  props: ['text'],
  setup(props, { slots }) {
    return () => h('span', { class: 'coupon-count' }, [slots.default?.(), String(props.text)]);
  },
});

test('coupon badge shows the unused count and disappears when the count is zero', async () => {
  async function render(count) {
    return renderToString(
      createApp(
        couponShortcuts,
        () => ({
          item: { icon: '/coupon.png', key: 'coupon', title: '优惠券' },
          shortcutSections: { member: [{ icon: '/coupon.png', key: 'coupon', title: '优惠券' }] },
          userStore: { numData: { unusedCouponCount: count } },
          openConfiguredShortcut() {},
        }),
        { 'uni-badge': CouponBadge },
      ),
    );
  }

  const empty = await render(0);
  const available = await render(3);

  assert.doesNotMatch(empty, /coupon-count/);
  assert.match(empty, /优惠券/);
  assert.match(available, /class="coupon-count"[\s\S]*?3/);
});
