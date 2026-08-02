require("dotenv").config();
const fs = require("fs");

async function main() {

    const officials = [
        process.env.OFFICIAL_1_ADDRESS,
        process.env.OFFICIAL_2_ADDRESS,
        process.env.OFFICIAL_3_ADDRESS,
        process.env.OFFICIAL_4_ADDRESS,
        process.env.OFFICIAL_5_ADDRESS
    ];

    const LandRegistry = await ethers.getContractFactory("LandRegistry");

    const contract = await LandRegistry.deploy(officials);

    await contract.waitForDeployment();

    const address = await contract.getAddress();

    console.log("=================================");
    console.log("LandRegistry Deployed");
    console.log(address);
    console.log("=================================");

    const artifact = await hre.artifacts.readArtifact("LandRegistry");

    if (!fs.existsSync("./deployments")) {
        fs.mkdirSync("./deployments");
    }

    fs.writeFileSync(
        "./deployments/LandRegistry.json",
        JSON.stringify(
            {
                address,
                abi: artifact.abi
            },
            null,
            2
        )
    );

    console.log("ABI Exported");
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});