const express = require("express");
const controller = require("../controllers/adminController");
const requireAdmin = require("../middlewares/requireAdmin");
const { csrfProtection } = require("../middlewares/csrf");

const router = express.Router();

router.get("/login", controller.loginPage);
router.post("/login", csrfProtection, controller.login);
router.post("/logout", requireAdmin, csrfProtection, controller.logout);

module.exports = router;
