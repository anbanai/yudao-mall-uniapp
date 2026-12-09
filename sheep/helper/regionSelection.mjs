export function resolveRegionSelection(areaTree, indexes) {
  const province = areaTree?.[indexes[0]];
  const city = province?.children?.[indexes[1]];
  const district = city?.children?.[indexes[2]];

  return {
    province_name: province?.name || '',
    province_id: province?.id ?? null,
    city_name: city?.name || '',
    city_id: city?.id ?? null,
    district_name: district?.name || '',
    district_id: district?.id ?? null,
  };
}

export function resolveImportedRegion(areas, address) {
  const { province_name: provinceName, city_name: cityName, district_name: districtName } = address;
  const municipality = /^(北京|天津|上海|重庆)市?$/.test(provinceName);
  const province = areas.find(
    (item) => item.name === provinceName || (municipality && item.name === provinceName + '市'),
  );
  if (!province) return null;

  const cities = province.children || [];
  let city = cities.find((item) => item.name === cityName);
  if (
    !city &&
    municipality &&
    districtName &&
    (!cityName || cityName === provinceName || cityName === province.name || cityName === '市辖区')
  ) {
    // 重庆城区和重庆郊县在商城地区树中分属不同节点。
    const matches = cities.filter((item) => item.children?.some((d) => d.name === districtName));
    if (matches.length === 1) city = matches[0];
  }
  const district = city?.children?.find((item) => item.name === districtName);
  if ((cityName || cities.length) && !city) return null;
  if ((districtName || city?.children?.length) && !district) return null;

  return {
    areaId: (district || city || province).id,
    areaName: [province.name, city?.name, district?.name].filter(Boolean).join(' '),
  };
}
