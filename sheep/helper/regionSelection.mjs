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
