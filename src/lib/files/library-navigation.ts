const libraryFilters = ["q", "projectId", "category", "mimeGroup", "status", "sort"];

export function libraryHref(filters: URLSearchParams, offset?: number) {
  const query = new URLSearchParams();
  for (const key of libraryFilters) {
    const value = filters.get(key);
    if (value) query.set(key, value);
  }
  if (offset && Number.isSafeInteger(offset) && offset > 0) query.set("offset", String(offset));
  const search = query.toString();
  return search ? `/files?${search}` : "/files";
}
