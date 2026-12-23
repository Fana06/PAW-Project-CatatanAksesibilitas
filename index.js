/**
 * Entry point root aplikasi Catatan Aksesibilitas Web (A11yLab).
 *
 * File ini menyediakan titik masuk standar `index.js` di root repository yang
 * meneruskan ekspor instance Express dan fungsi `startServer()` dari `app.js`.
 * Dengan demikian, aplikasi dapat dijalankan melalui `node index.js` maupun
 * `node app.js`, sementara suite pengujian tetap mengimpor `app.js` tanpa
 * langsung menyalakan listener server.
 */

const app = require("./app");

if (require.main === module) {
  app.startServer();
}

module.exports = app;
module.exports.startServer = app.startServer;
