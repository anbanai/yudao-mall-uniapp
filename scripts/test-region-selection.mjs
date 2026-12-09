import assert from 'node:assert/strict';
import { resolveRegionSelection } from '../sheep/helper/regionSelection.mjs';

const areaTree = [
  {
    id: 810000,
    name: '香港特别行政区',
    children: [],
  },
  {
    id: 110000,
    name: '北京市',
    children: [
      {
        id: 110100,
        name: '北京市',
        children: [{ id: 110101, name: '东城区', children: [] }],
      },
    ],
  },
];

assert.deepEqual(resolveRegionSelection(areaTree, [0, 0, 0]), {
  province_name: '香港特别行政区',
  province_id: 810000,
  city_name: '',
  city_id: null,
  district_name: '',
  district_id: null,
});

assert.deepEqual(resolveRegionSelection(areaTree, [1, 0, 0]), {
  province_name: '北京市',
  province_id: 110000,
  city_name: '北京市',
  city_id: 110100,
  district_name: '东城区',
  district_id: 110101,
});

console.log('region selection checks passed');
