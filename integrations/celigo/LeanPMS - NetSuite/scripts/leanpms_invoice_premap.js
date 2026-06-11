function preMapFunction(options) {
  return options.data.map(function(d) {

    // Build unique external ID for NS invoice upsert / deduplication
    d.externalid = 'LEANPMS-' + String(d.id);

    // Rename billitem_set -> item[] for NS invoice Items sublist mapping
    if (Array.isArray(d.billitem_set) && d.billitem_set.length > 0) {
      d.item = d.billitem_set.map(function(line, idx) {
        var desc = (line.description || line.short_description || '').substring(0, 300);
        // Sanitise special characters that break JSON bodies
        desc = desc.replace(/"/g, ' inches').replace(//g, ' ').replace(/
/g, ' ').replace(/	/g, ' ');
        return {
          erp_code:    line.erp_code || '',
          description: desc,
          quantity:    line.quantity || 1,
          rate:        line.value   || 0,
          amount:      line.value   || 0
        };
      });
    } else {
      d.item = [];
    }

    return { data: d };
  });
}
