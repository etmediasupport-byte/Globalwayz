/**
 * Arranges services for display: categories hold their services and subcategories, and a nested
 * service is listed under its parent. Categories without services are left out.
 */
export function buildCatalogue(categories, services) {
  const serviceIds = new Set(services.map(({ id }) => id));
  const categoryIds = new Set(categories.map(({ id }) => id));
  const withChildren = (service) => ({
    ...service,
    children: services.filter(({ parentId }) => parentId === service.id).map(withChildren),
  });

  const build = (parentId) =>
    categories
      .filter((category) =>
        parentId ? category.parentId === parentId : !categoryIds.has(category.parentId),
      )
      .map((category) => ({
        ...category,
        services: services
          .filter(
            (service) => service.categoryId === category.id && !serviceIds.has(service.parentId),
          )
          .map(withChildren),
        subcategories: build(category.id),
      }))
      .filter((category) => category.services.length > 0 || category.subcategories.length > 0);

  return build(null);
}
