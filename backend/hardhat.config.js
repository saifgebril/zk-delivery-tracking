// Hardhat settings, same compiler version and optimizer as in Remix

require("@nomicfoundation/hardhat-toolbox");

module.exports = {
  solidity: { version: "0.8.20", settings: { optimizer: { enabled: true, runs: 200 } } },
  paths: { sources: "./contracts", tests: "./tests" },
  mocha: { timeout: 120000 },
};
