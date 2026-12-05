// Date utilities for ShopLedger (Indian DD/MM/YYYY format)

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

// Both stored dates and date-picker values use a YYYY-MM-DD comparison key.
exports.normalizeDateKey = function (str) {
  var input = String(str || '').trim();
  var iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(input);
  var local = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(input);
  if (!iso && !local) return '';

  var year = iso ? iso[1] : local[3];
  var month = (iso || local)[2];
  var day = iso ? iso[3] : local[1];
  var key = year + '-' + pad2(month) + '-' + pad2(day);
  var date = new Date(key);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === key ? key : '';
};

exports.getFiscalYear = function (dateStr) {
  var key = exports.normalizeDateKey(dateStr);
  if (!key) return 'FY21-22';
  var parts = key.split('-');
  var month = parseInt(parts[1], 10);
  var year = parseInt(parts[0], 10);
  if (month >= 4) {
    return 'FY' + String(year).slice(-2) + '-' + String(year + 1).slice(-2);
  }
  return 'FY' + String(year - 1).slice(-2) + '-' + String(year).slice(-2);
};
