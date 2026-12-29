'use strict';
/* ============================================================
   Vercel Serverless Entry
   ------------------------------------------------------------
   Vercel /api/* requests ko is file par bhejta hai (vercel.json
   rewrites). Asal kaam backend/server.js ka handler karta hai —
   wahi code local par `node backend/server.js` se bhi chalta hai.
   ============================================================ */

module.exports = require('../backend/server').handler;
