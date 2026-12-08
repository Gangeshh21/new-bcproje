require("@nomicfoundation/hardhat-toolbox");
require("hardhat-gas-reporter");
require("dotenv").config();

module.exports = {

    solidity: {
        version: "0.8.28",

        settings: {

            optimizer: {
                enabled: true,
                runs: 200
            },

            viaIR: true

        }
    },

    networks: {

        ganache: {

            url:
                process.env.GANACHE_RPC_URL,

            chainId:
                Number(
                    process.env.GANACHE_CHAIN_ID
                ),

            accounts: [
                process.env.DEPLOYER_PRIVATE_KEY
            ]

        }

    },

    gasReporter: {

        enabled:
            process.env.REPORT_GAS === "true",

        currency: "USD",

        outputFile:
            "gas-report.txt",

        noColors: true

    }

};