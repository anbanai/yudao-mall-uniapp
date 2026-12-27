import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import dayjs from 'dayjs';
import { computed, reactive } from 'vue';
import { concat } from '../sheep/helper/lodash.js';
import { resetPagination } from '../sheep/helper/utils.js';

const source = readFileSync(new URL('../pages/user/wallet/score.vue', import.meta.url), 'utf8');
const script = source
  .match(/<script setup>([\s\S]*?)<\/script>/)[1]
  .replace(/^\s*import .*?;$/gm, '');

async function openScorePage() {
  const requests = [];
  const hooks = {};
  const dependencies = {
    computed,
    reactive,
    concat,
    resetPagination,
    dayjs,
    sheep: { $platform: { device: { statusBarHeight: 0 } } },
    onLoad: (fn) => (hooks.load = fn),
    onReachBottom: (fn) => (hooks.bottom = fn),
    PointApi: {
      async getPointRecordPage(params) {
        requests.push(params);
        const { pageNo, pageSize } = params;
        const records = Array.from({ length: pageSize + 1 }, (_, id) => ({ id }));
        const list = records.slice((pageNo - 1) * pageSize, pageNo * pageSize);
        return { code: 0, data: { list, total: records.length } };
      },
    },
  };
  const setup = new Function(
    ...Object.keys(dependencies),
    script + '\nreturn { state, dateFilterText, onChangeTime, onChange };',
  );
  const page = setup(...Object.values(dependencies));
  await hooks.load();
  return { ...page, requests, bottom: hooks.bottom };
}

function assertAllTime(params) {
  assert.ok(!('createTime[0]' in params));
  assert.ok(!('createTime[1]' in params));
}

test('进入积分明细默认显示全部时间，查询不带日期', async () => {
  const { dateFilterText, requests } = await openScorePage();
  assertAllTime(requests[0]);
  assert.equal(dateFilterText.value, '全部时间');
});

test('全部时间还有最后一条记录时可以翻页加载', async () => {
  const { bottom, requests, state } = await openScorePage();
  await bottom();
  assert.deepEqual(
    requests.map((item) => item.pageNo),
    [1, 2],
  );
  assertAllTime(requests[1]);
  assert.equal(state.pagination.list.length, state.pagination.total);
  assert.equal(state.loadStatus, 'noMore');
});

test('选择日期后从第一页按完整日期查询，切换收支保留日期，清除后恢复全部时间', async () => {
  const { dateFilterText, requests, onChangeTime, onChange, bottom } = await openScorePage();
  await bottom();
  await onChangeTime(['2026-10-09', '2026-12-21']);
  assert.equal(dateFilterText.value, '2026-10-09~2026-12-21');
  assert.equal(requests.at(-1).pageNo, 1);
  assert.equal(requests.at(-1)['createTime[0]'], '2026-10-09 00:00:00');
  assert.equal(requests.at(-1)['createTime[1]'], '2026-12-21 23:59:59');
  await onChange({ index: 1 });
  assert.equal(requests.at(-1).addStatus, 'true');
  assert.equal(requests.at(-1)['createTime[0]'], '2026-10-09 00:00:00');
  await onChangeTime(['2026-12-21', '2026-12-21']);
  assert.equal(dateFilterText.value, '2026-12-21');
  await bottom();
  assert.equal(requests.at(-1)['createTime[0]'], '2026-12-21 00:00:00');
  assert.equal(requests.at(-1)['createTime[1]'], '2026-12-21 23:59:59');
  await onChangeTime([]);
  assertAllTime(requests.at(-1));
  assert.equal(requests.at(-1).pageNo, 1);
  assert.equal(requests.at(-1).addStatus, 'true');
  assert.equal(dateFilterText.value, '全部时间');
});

test('选完日期立即清除时，未完成的筛选请求不会混入全部记录', async () => {
  const { onChangeTime, state } = await openScorePage();
  onChangeTime(['2026-10-09', '2026-12-21']);
  await onChangeTime([]);
  assert.equal(state.pagination.list.length, state.pagination.pageSize);
});
