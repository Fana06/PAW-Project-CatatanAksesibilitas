require("dotenv").config();
const { Sequelize } = require("sequelize");

const sequelize = new Sequelize(
  process.env.DB_NAME || "a11ylab_db",
  process.env.DB_USER || "postgres",
  process.env.DB_PASS || "",
  {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 5432,
    dialect: "postgres",
    logging: false,
    dialectOptions: {
      connectionTimeoutMillis: 5000,
      statement_timeout: 9000
    },
    pool: {
      acquire: 10000
    }
  }
);

module.exports = sequelize;
