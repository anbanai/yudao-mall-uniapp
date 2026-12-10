export async function visibleStoreGroups(groups, checkEligibility) {
  const isNewcomer = (group) => group.name?.trim() === '新人专区';
  if (!groups.some(isNewcomer)) return groups;
  try {
    if (await checkEligibility()) return groups;
  } catch {
    // An unavailable identity check only affects the newcomer section.
  }
  return groups.filter((group) => !isNewcomer(group));
}
