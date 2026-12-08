require("dotenv").config();

const fs = require("fs");

async function main() {

    console.log(
        "========================================"
    );

    console.log(
        "GeoChain-Redact Deployment"
    );

    console.log(
        "========================================"
    );


    // =====================================================
    // OFFICIAL ADDRESSES
    // =====================================================

    const officials = [

        process.env.OFFICIAL_1_ADDRESS,

        process.env.OFFICIAL_2_ADDRESS,

        process.env.OFFICIAL_3_ADDRESS,

        process.env.OFFICIAL_4_ADDRESS,

        process.env.OFFICIAL_5_ADDRESS

    ];


    // =====================================================
    // VALIDATE OFFICIALS
    // =====================================================

    for (
        let i = 0;
        i < officials.length;
        i++
    ) {

        if (
            !officials[i]
        ) {

            throw new Error(
                `OFFICIAL_${i + 1}_ADDRESS is missing from .env`
            );

        }

    }


    console.log(
        "Configured Officials:"
    );


    officials.forEach(
        (address, index) => {

            console.log(
                `${index + 1}: ${address}`
            );

        }
    );


    // =====================================================
    // DEPLOY
    // =====================================================

    const LandRegistry =
        await ethers.getContractFactory(
            "LandRegistry"
        );


    console.log(
        "\nDeploying LandRegistry..."
    );


    const contract =
        await LandRegistry.deploy(
            officials
        );


    await contract.waitForDeployment();


    const address =
        await contract.getAddress();


    // =====================================================
    // NETWORK
    // =====================================================

    const network =
        await ethers.provider.getNetwork();


    console.log(
        "\n========================================"
    );

    console.log(
        "LandRegistry Deployed"
    );

    console.log(
        "Contract:",
        address
    );

    console.log(
        "Chain ID:",
        network.chainId.toString()
    );

    console.log(
        "========================================"
    );


    // =====================================================
    // VERIFY OFFICIAL CONFIGURATION
    // =====================================================

    console.log(
        "\nChecking officials..."
    );


    for (
        let i = 0;
        i < officials.length;
        i++
    ) {

        const status =
            await contract.officials(
                officials[i]
            );


        console.log(
            `Official ${i + 1}:`,
            status
        );


        if (
            !status
        ) {

            throw new Error(
                `Official ${i + 1} was not configured correctly`
            );

        }

    }


    // =====================================================
    // VERIFY APPROVAL THRESHOLD
    // =====================================================

    const threshold =
        await contract.approvalThreshold();


    console.log(
        "\nApproval Threshold:",
        threshold.toString()
    );


    if (
        threshold.toString() !== "3"
    ) {

        throw new Error(
            "Approval threshold is not 3"
        );

    }


    // =====================================================
    // ARTIFACT
    // =====================================================

    const artifact =
        await hre.artifacts.readArtifact(
            "LandRegistry"
        );


    // =====================================================
    // DEPLOYMENTS DIRECTORY
    // =====================================================

    const deploymentsDir =
        "./deployments";


    if (
        !fs.existsSync(
            deploymentsDir
        )
    ) {

        fs.mkdirSync(
            deploymentsDir,
            {
                recursive: true
            }
        );

    }


    // =====================================================
    // SAVE DEPLOYMENT
    // =====================================================

    fs.writeFileSync(

        `${deploymentsDir}/LandRegistry.json`,

        JSON.stringify(

            {

                address,

                chainId:
                    network.chainId.toString(),

                abi:
                    artifact.abi,

                officials,

                approvalThreshold:
                    threshold.toString()

            },

            null,

            2

        )

    );


    console.log(
        "\nDeployment saved to:"
    );

    console.log(
        "./deployments/LandRegistry.json"
    );


    // =====================================================
    // COPY ABI + ADDRESS TO FRONTEND
    // =====================================================

    const frontendContractDir =
        "./frontend/src/contract";


    if (
        !fs.existsSync(
            frontendContractDir
        )
    ) {

        fs.mkdirSync(
            frontendContractDir,
            {
                recursive: true
            }
        );

    }


    fs.writeFileSync(

        `${frontendContractDir}/LandRegistry.json`,

        JSON.stringify(

            {

                address,

                chainId:
                    network.chainId.toString(),

                abi:
                    artifact.abi

            },

            null,

            2

        )

    );


    console.log(
        "Frontend contract ABI/address updated."
    );


    console.log(
        "\n========================================"
    );

    console.log(
        "Deployment Complete"
    );

    console.log(
        "========================================"
    );

}


main().catch(
    (error) => {

        console.error(
            "\nDeployment failed:"
        );

        console.error(
            error
        );

        process.exit(1);

    }
);