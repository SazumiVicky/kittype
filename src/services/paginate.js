export async function sazumi_paginate(sazumi_model, sazumi_filter, { sort: sazumi_sort, page: sazumi_page, size: sazumi_size = 25, select: sazumi_select = '' }) {
  const sazumi_total = await sazumi_model.countDocuments(sazumi_filter);
  const sazumi_pages = Math.max(1, Math.ceil(sazumi_total / sazumi_size));
  const sazumi_current = Math.min(sazumi_page, sazumi_pages);
  const sazumi_rows = await sazumi_model.find(sazumi_filter).select(sazumi_select).sort(sazumi_sort)
    .skip((sazumi_current - 1) * sazumi_size).limit(sazumi_size).lean();
  return { rows: sazumi_rows, total: sazumi_total, page: sazumi_current, pages: sazumi_pages };
}
