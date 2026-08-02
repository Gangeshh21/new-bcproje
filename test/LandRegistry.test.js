const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("LandRegistry", function () {

    let contract;
    let owner;
    let official1;
    let official2;
    let official3;
    let official4;
    let official5;
    let user;

    beforeEach(async function () {

        [
            owner,
            official1,
            official2,
            official3,
            official4,
            official5,
            user
        ] = await ethers.getSigners();

        const LandRegistry = await ethers.getContractFactory("LandRegistry");

        contract = await LandRegistry.deploy([
            official1.address,
            official2.address,
            official3.address,
            official4.address,
            official5.address
        ]);

        await contract.waitForDeployment();

    });

    it("Register Land", async function () {

        await contract.connect(user).registerLand(
            "101",
            "1200",
            "Bangalore",
            "QmDocument",
            "HASH123",
            "CHECK123"
        );

        const land = await contract.getLand(1);

        expect(land.surveyNumber).to.equal("101");

        expect(land.area).to.equal("1200");

    });

    it("Correction Flow", async function () {

        await contract.connect(user).registerLand(
            "101",
            "1200",
            "Bangalore",
            "QmDocument",
            "HASH123",
            "CHECK123"
        );

        await contract.connect(user).requestCorrection(
            1,
            "1500",
            "Mysore",
            "QmNew",
            "HASH123",
            "CHECK999"
        );

        await contract.connect(official1).approveCorrection(1);

        await contract.connect(official2).approveCorrection(1);

        await contract.connect(official3).approveCorrection(1);

        const land = await contract.getLand(1);

        expect(land.area).to.equal("1500");

        expect(land.location).to.equal("Mysore");

    });

});