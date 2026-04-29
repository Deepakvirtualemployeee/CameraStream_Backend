"use strict";

const mongoose = require("mongoose");

const connectToDatabase = async (dbUrl) => {
  return mongoose.connect(dbUrl, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });
};

module.exports = { connectToDatabase };
