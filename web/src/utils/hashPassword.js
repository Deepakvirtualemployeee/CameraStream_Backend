const bcrypt = require("bcryptjs");

const hashPassword = async (plainPassword) => {
  return bcrypt.hash(plainPassword, 10);
};

module.exports = {
  hashPassword,
};
