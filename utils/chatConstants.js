/**
 * Konstanta bersama untuk fitur AI Accessibility Assistant (`utils/chatConstants.js`).
 * Dipakai oleh middleware `validatechat`, `chatGuardrail`, dan template `views/assistant.ejs`
 * agar batas panjang pesan di backend dan frontend selalu sinkron.
 */

const MAX_MESSAGE_LENGTH = 4000;

module.exports = { MAX_MESSAGE_LENGTH };
