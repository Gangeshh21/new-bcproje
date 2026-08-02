require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

module.exports = {
  solidity: "0.8.28",
  networks: {
    ganache: {
      url: process.env.GANACHE_RPC_URL,
      chainId: Number(process.env.GANACHE_CHAIN_ID),
      accounts: [process.env.DEPLOYER_PRIVATE_KEY],
    },
  },
};